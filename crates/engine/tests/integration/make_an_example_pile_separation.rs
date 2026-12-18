//! Integration test: Make an Example pile-separation flow (Battlefield).
//!
//! Regression guard for the Battlefield `PileSource` path. Verifies:
//! 1. Parse Make an Example Oracle text → `SeparateIntoPiles` effect.
//! 2. Cast it → opponent partitions their creatures.
//! 3. Controller chooses a pile → chosen pile is sacrificed.

use engine::game::scenario::{GameScenario, P0, P1};
use engine::types::actions::GameAction;
use engine::types::game_state::{PileSide, WaitingFor};
use engine::types::identifiers::ObjectId;
use engine::types::mana::{ManaType, ManaUnit};
use engine::types::phase::Phase;

fn floating_mana(generic: usize, black: usize) -> Vec<ManaUnit> {
    let mut pool = Vec::new();
    for _ in 0..generic {
        pool.push(ManaUnit::new(
            ManaType::Colorless,
            ObjectId(0),
            false,
            vec![],
        ));
    }
    for _ in 0..black {
        pool.push(ManaUnit::new(ManaType::Black, ObjectId(0), false, vec![]));
    }
    pool
}

/// Full Make an Example flow driven through the production Oracle parser.
///
/// Make an Example: Each opponent separates the creatures they control into
/// two piles. For each opponent, you choose one of their piles. Each creature
/// in the chosen piles is sacrificed.
#[test]
fn make_an_example_full_flow() {
    let mut scenario = GameScenario::new();
    scenario.at_phase(Phase::PreCombatMain);

    // P1 controls 3 creatures.
    let c1 = scenario.add_creature(P1, "Bear", 2, 2).id();
    let c2 = scenario.add_creature(P1, "Wolf", 3, 3).id();
    let c3 = scenario.add_creature(P1, "Elk", 3, 3).id();

    // Make an Example costs {3}{B}.
    let oracle_text = "Each opponent separates the creatures they control into \
                       two piles. For each opponent, you choose one of their \
                       piles. Each opponent sacrifices the creatures in their chosen pile.";
    let spell_builder =
        scenario.add_spell_to_hand_from_oracle(P0, "Make an Example", false, oracle_text);
    let spell_id = spell_builder.id();

    // Give P0 enough mana.
    scenario.with_mana_pool(P0, floating_mana(3, 1));

    let mut runner = scenario.build();

    // Cast Make an Example and resolve.
    let outcome = runner.cast(spell_id).resolve();

    // After resolution, P1 should be partitioning their creatures.
    match outcome.final_waiting_for() {
        WaitingFor::SeparatePilesPartition {
            player, eligible, ..
        } => {
            assert_eq!(*player, P1, "opponent should be the partitioner");
            assert_eq!(eligible.len(), 3, "should have 3 creatures");
            assert!(eligible.contains(&c1));
            assert!(eligible.contains(&c2));
            assert!(eligible.contains(&c3));
        }
        other => panic!("expected SeparatePilesPartition, got {other:?}"),
    }

    // P1 separates: c1, c2 in pile A; c3 in pile B.
    runner
        .act(GameAction::SubmitPilePartition {
            pile_a: vec![c1, c2],
        })
        .expect("partition accepted");

    // Now P0 should be choosing a pile.
    match &runner.state().waiting_for {
        WaitingFor::SeparatePilesChoice { player, .. } => {
            assert_eq!(*player, P0, "controller should choose");
        }
        other => panic!("expected SeparatePilesChoice, got {other:?}"),
    }

    // P0 chooses pile A (c1, c2) — those are sacrificed.
    runner
        .act(GameAction::ChoosePile { pile: PileSide::A })
        .expect("pile choice accepted");

    // Verify: chosen pile (c1, c2) should be sacrificed (moved to graveyard).
    assert!(
        !runner.state().battlefield.contains(&c1),
        "c1 should be sacrificed"
    );
    assert!(
        !runner.state().battlefield.contains(&c2),
        "c2 should be sacrificed"
    );
    // Verify: unchosen pile (c3) should remain on battlefield.
    assert!(
        runner.state().battlefield.contains(&c3),
        "c3 should remain on battlefield"
    );

    // Verify sacrificed creatures are in graveyard.
    let gy = &runner
        .state()
        .players
        .iter()
        .find(|p| p.id == P1)
        .unwrap()
        .graveyard;
    assert!(gy.contains(&c1), "c1 should be in graveyard");
    assert!(gy.contains(&c2), "c2 should be in graveyard");

    assert!(matches!(
        runner.state().waiting_for,
        WaitingFor::Priority { player } if player == P0
    ));
}

/// Candidate regression for the interaction between a pile's outer member walk
/// and a member's replacement-choice pause. It is intentionally ignored until it
/// has been compiled and run with the pinned toolchain: it is not evidence of an
/// observed failure (or of a successful fix).
#[test]
#[ignore = "CP1 investigation: pinned Rust toolchain unavailable; not yet compiled or run"]
fn chosen_pile_waits_for_each_sacrifice_replacement_before_advancing() {
    use engine::types::ability::{
        AbilityDefinition, AbilityKind, Effect, ReplacementDefinition, TargetFilter,
    };
    use engine::types::events::GameEvent;
    use engine::types::replacements::ReplacementEvent;
    use engine::types::zones::{EtbTapState, Zone};

    fn redirect(description: &str) -> ReplacementDefinition {
        ReplacementDefinition::new(ReplacementEvent::Moved)
            .destination_zone(Zone::Graveyard)
            .execute(AbilityDefinition::new(
                AbilityKind::Spell,
                Effect::ChangeZone {
                    actor: engine::types::ability::LibraryInstructionActor::Controller,
                    library_shuffle: Default::default(),
                    destination: Zone::Exile,
                    origin: None,
                    target: TargetFilter::SelfRef,
                    owner_library: false,
                    enter_transformed: false,
                    enters_under: None,
                    enter_tapped: EtbTapState::Unspecified,
                    enters_attacking: false,
                    up_to: false,
                    enter_with_counters: vec![],
                    conditional_enter_with_counters: vec![],
                    face_down_profile: None,
                    enters_modified_if: None,
                },
            ))
            .description(description.to_string())
    }

    let mut scenario = GameScenario::new();
    scenario.at_phase(Phase::PreCombatMain);
    let first = scenario.add_creature(P1, "First", 2, 2).id();
    let second = scenario.add_creature(P1, "Second", 2, 2).id();
    let unchosen = scenario.add_creature(P1, "Unchosen", 2, 2).id();
    // Same redirect shape as mill_double_redirect_choice_continuation: two
    // separate sources force a replacement-ordering decision on each move.
    for name in ["Redirect one", "Redirect two"] {
        scenario
            .add_creature(P0, name, 0, 0)
            .as_enchantment()
            .with_replacement_definition(redirect(name));
    }
    let spell = scenario
        .add_spell_to_hand_from_oracle(
            P0,
            "Make an Example",
            false,
            "Each opponent separates the creatures they control into two piles. \
             For each opponent, you choose one of their piles. \
             Each opponent sacrifices the creatures in their chosen pile.",
        )
        .id();
    scenario.with_mana_pool(P0, floating_mana(3, 1));
    let mut runner = scenario.build();
    let outcome = runner.cast(spell).resolve();
    assert!(matches!(
        outcome.final_waiting_for(),
        WaitingFor::SeparatePilesPartition { player, .. } if *player == P1
    ));
    runner
        .act(GameAction::SubmitPilePartition {
            pile_a: vec![first, second],
        })
        .expect("partition the two selected creatures into A");
    assert!(matches!(
        runner.state().waiting_for,
        WaitingFor::SeparatePilesChoice { player, .. } if player == P0
    ));
    let result = runner
        .act(GameAction::ChoosePile { pile: PileSide::A })
        .expect("choose the two-member pile");
    let mut events = result.events;
    assert!(
        matches!(runner.state().waiting_for, WaitingFor::ReplacementChoice { .. }),
        "the first member's replacement decision must remain answerable: {:?}",
        runner.state().waiting_for
    );
    assert!(runner.state().battlefield.contains(&first));
    assert!(
        runner.state().battlefield.contains(&second),
        "the later member must not run before the first decision"
    );

    let mut answers = 0;
    for _ in 0..8 {
        if !matches!(runner.state().waiting_for, WaitingFor::ReplacementChoice { .. }) {
            break;
        }
        events.extend(
            runner
                .act(GameAction::ChooseReplacement { index: 0 })
                .expect("answer the current replacement choice")
                .events,
        );
        answers += 1;
    }
    assert!(answers >= 1, "the test must actually exercise a pause");
    assert!(matches!(runner.state().waiting_for, WaitingFor::Priority { .. }));
    assert!(runner.state().exile.contains(&first));
    assert!(runner.state().exile.contains(&second));
    assert!(runner.state().battlefield.contains(&unchosen));
    let moved: Vec<_> = events
        .iter()
        .filter_map(|event| match event {
            GameEvent::ZoneChanged { object_id, to: Zone::Exile, .. }
                if *object_id == first || *object_id == second => Some(*object_id),
            _ => None,
        })
        .collect();
    assert_eq!(moved, vec![first, second], "each chosen member moves once, in order");
}

/// Candidate multiplayer departure probe; it has not been compiled or run.
/// The controller, queued partitioner, and current partitioner are different
/// actors; the public boundary does not impersonate the prompt owner.
#[test]
#[ignore = "CP1 investigation: pinned Rust toolchain unavailable; not yet compiled or run"]
fn departing_partitioner_does_not_leave_a_prompt_for_a_departed_player() {
    use engine::game::engine::apply;
    use engine::types::player::PlayerId;
    const P2: PlayerId = PlayerId(2);

    for leaver in [P0, P1, P2] {
        let mut scenario = GameScenario::new_n_player(3, 42);
        scenario.at_phase(Phase::PreCombatMain);
        let first = scenario.add_creature(P1, "First opponent", 2, 2).id();
        scenario.add_creature(P2, "Second opponent", 2, 2);
        let spell = scenario
            .add_spell_to_hand_from_oracle(
                P0,
                "Make an Example",
                false,
                "Each opponent separates the creatures they control into two piles. \
                 For each opponent, you choose one of their piles. \
                 Each opponent sacrifices the creatures in their chosen pile.",
            )
            .id();
        scenario.with_mana_pool(P0, floating_mana(3, 1));
        let mut runner = scenario.build();
        let outcome = runner.cast(spell).resolve();
        assert!(matches!(
            outcome.final_waiting_for(),
            WaitingFor::SeparatePilesPartition { player, .. } if *player == P1
        ));
        apply(
            runner.state_mut(),
            leaver,
            GameAction::Concede { player_id: leaver },
        )
        .expect("a player may concede without owning the open decision");
        if leaver == P2 {
            assert!(matches!(
                runner.state().waiting_for,
                WaitingFor::SeparatePilesPartition { player, .. } if player == P1
            ));
            apply(
                runner.state_mut(),
                P1,
                GameAction::SubmitPilePartition { pile_a: vec![first] },
            )
            .expect("the surviving partitioner can answer");
        }
        assert_ne!(
            runner.state().waiting_for.acting_player(),
            Some(leaver),
            "a departed player must not be asked to act"
        );
    }
}
