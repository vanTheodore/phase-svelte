# CP1: índice individual de evidencia de acciones

Este índice cubre los **145 nombres distintos** de `GameAction` (146 ramas TypeScript: `TapForConvoke` aparece dos veces). Es un registro de seguimiento, **no una auditoría exhaustiva terminada**. Las familias proceden del inventario, no implican igualdad semántica ni certificación.

**Estado actual: 112/145 auditadas estáticamente; 33 sin cerrar** (3 revisiones parciales y 30 pendientes). `ChooseTarget` y `SelectTargets` se cierran estáticamente en sus matrices [individual](cp1-targets-audit.md#matriz-de-cierre-de-choosetarget-posterior-a-b88f111) y [bulk](cp1-select-targets-audit.md); `SelectCards` se cierra estáticamente en su [matriz](cp1-select-cards-work.md), con límites explícitos de suspensión. La [matriz de anuncio y variantes](cp1-casting-announcement-audit.md) añade 14 variantes estáticas. Las [ofertas de resolución y elecciones de participantes](cp1-offers-player-election-audit.md) añaden 11 variantes estáticas. El [seguimiento de outside-game y selecciones](cp1-selection-audit.md#seguimiento-independiente-posterior-a-61d0bff) cierra estáticamente `ChooseOutsideGameCards` con límites; los candidatos de pilas siguen sin compilar ni ejecutar. No hay variantes clasificadas todavía como auditadas y verificadas mediante ejecución, bloqueadas por dependencia concreta o no aplicables. La integración con servidor real es una limitación independiente de la auditoría local.

**C completo** = **auditada estáticamente**: recorrido y contrato estáticos examinados, incluidos límites conocidos, no garantía de corrección ni ejecución integral; **C parcial** = **parcial**: existe información, pero faltan partes relevantes del recorrido; **P** = **pendiente**: sin revisión individual suficiente; **E** = **verificada mediante ejecución** en el alcance explícitamente indicado (ninguna fila tiene esta clasificación); **W**, **K**, **S**: al menos un escenario de esa variante o suboperación con WASM, Worker o simulación, respectivamente, no cobertura completa ni clasificación de ejecución integral. **Servidor**: ninguna fila tiene integración real comprobada; no se marca como aprobada. Las celdas `—` significan sin evidencia registrada aquí, no prueba de ausencia de tests.

**Procedencia, no un grado adicional de cobertura:** **H** = clasificación completa heredada de `63b7d70`, rutas principales contrastadas sin segunda auditoría integral; **I** = trabajo de esta etapa, independiente de la clasificación heredada, con el alcance señalado en Lectura; **R2** = lote de `bcd4c6c` reexaminado independientemente en `d1bc6ec`; `CipherEncode` se completó estáticamente después, con el límite documentado; **—** = sin revisión individual suficiente. R2 no significa ejecución. Los 21 H siguen sus evidencias históricas, sin rebajarlos ni atribuirles R2. Una revisión parcial I no implica contrato cerrado.

Las reglas comunes de cola, cancelación, replay y autoridad están en [la matriz principal](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual). Su aplicación concreta a las filas P, incluidos turnos, prioridad, identidad y eventos invalidantes, sigue **pendiente**. Las tablas de pago y de inicio indicadas abajo desglosan las rutas C parcial; la tabla principal distingue los subcasos standing, Add, Remove y concesión. El hecho de que una acción se nombre en un inventario no la convierte en auditada.

| Variante | Familia de inventario | Lectura | Procedencia | WASM | Worker | Simulación | Detalle de alcance |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `PassPriority` | Prioridad y autopase | C completo | I | W parcial | K parcial | S parcial | [Auditoría de prioridad y preferencias](transmutation.md#cp1--prioridad-autopase-y-preferencias-del-actor); [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual) |
| `SetAutoPass` | Prioridad y autopase | C completo | I | W parcial | K parcial | S parcial | [Auditoría de prioridad y preferencias](transmutation.md#cp1--prioridad-autopase-y-preferencias-del-actor); [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual) |
| `CancelAutoPass` | Prioridad y autopase | C completo | I | W parcial | — | S parcial | [Auditoría de prioridad y preferencias](transmutation.md#cp1--prioridad-autopase-y-preferencias-del-actor); [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual) |
| `ReorderHand` | Preferencias actor y presentación | C completo | I | W parcial | — | S parcial | [Auditoría de prioridad y preferencias](transmutation.md#cp1--prioridad-autopase-y-preferencias-del-actor); [Corrección y límites](transmutation.md#cp1--incremento-16-mano-y-atajos) |
| `SetPhaseStops` | Preferencias actor y presentación | C completo | I | W parcial | — | S parcial | [Auditoría de prioridad y preferencias](transmutation.md#cp1--prioridad-autopase-y-preferencias-del-actor); [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual) |
| `SetPriorityPassingMode` | Preferencias actor y presentación | C completo | I | — | — | S parcial | [Auditoría de prioridad y preferencias](transmutation.md#cp1--prioridad-autopase-y-preferencias-del-actor); [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual) |
| `SetPriorityYield` | Preferencias actor y presentación | C completo | I | W parcial | — | S parcial | [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual); [Add integrado y ClearAll; estado histórico de Remove](transmutation.md#cp1--incremento-15-yield-integrado-en-match-y-recuperación); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `SetMayTriggerAutoChoice` | Preferencias actor y presentación | C completo | I | — | — | — | [Revocación de elecciones guardadas](transmutation.md#cp1--revocación-de-elecciones-automáticas-guardadas) |
| `SetReplacementAutoChoice` | Preferencias actor y presentación | C completo | I | — | — | — | [Revocación de elecciones guardadas](transmutation.md#cp1--revocación-de-elecciones-automáticas-guardadas) |
| `SetTriggerOrderTemplate` | Preferencias actor y presentación | C completo | I | W parcial | — | S parcial | [Auditoría de prioridad y preferencias](transmutation.md#cp1--prioridad-autopase-y-preferencias-del-actor); [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual); solo ClearAll |
| `BeginResolveAll` | Resolver todo y consentimiento | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-completa-de-atajos-y-consentimiento) |
| `RespondResolveAllConsent` | Resolver todo y consentimiento | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-completa-de-atajos-y-consentimiento) |
| `RevokeResolveAllConsent` | Resolver todo y consentimiento | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-completa-de-atajos-y-consentimiento) |
| `SayPhrase` | Observaciones, concesión y permisos | P | — | — | — | — | Contrato individual pendiente |
| `UnAction` | Observaciones, concesión y permisos | P | — | — | — | — | Contrato individual pendiente |
| `Concede` | Observaciones, concesión y permisos | C completo | I | W parcial | — | S parcial | [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `Debug` | Observaciones, concesión y permisos | P | — | — | — | — | Contrato individual pendiente |
| `GrantDebugPermission` | Observaciones, concesión y permisos | P | — | — | — | — | Contrato individual pendiente |
| `RevokeDebugPermission` | Observaciones, concesión y permisos | P | — | — | — | — | Contrato individual pendiente |
| `DeclareShortcut` | Atajos y propuestas | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-completa-de-atajos-y-consentimiento) |
| `RespondToShortcut` | Atajos y propuestas | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-completa-de-atajos-y-consentimiento) |
| `DeclineShortcut` | Atajos y propuestas | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-completa-de-atajos-y-consentimiento) |
| `PrecastCopyShortcut` | Atajos y propuestas | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-completa-de-atajos-y-consentimiento) |
| `RollPlanarDie` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `PlayLand` | Acciones de prioridad y lanzamiento | C completo | I | W parcial | — | — | [Contratos](transmutation.md#cp1--matriz-de-contratos-auditados-y-estado-actual); solo supervivencia tras preferencia; [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `CastSpell` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `Foretell` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `ActivateAbility` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `Equip` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `CrewVehicle` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `ActivateStation` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `SaddleMount` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `Transform` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `PlayFaceDown` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `TurnFaceUp` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `DeclareCompanion` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `CompanionToHand` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `EndContinuousEffect` | Acciones de prioridad y lanzamiento | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `DeclareAttackers` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `DeclareBlockers` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `AssignCombatDamage` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `AssignBlockerDamage` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `PayCombatTax` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `ChooseUntap` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `ChooseExert` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `ChooseEnlist` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `HarmonizeTap` | Combate | C completo | H | — | — | — | [Rutas y límites](transmutation.md#cp1--auditoría-estática-de-declaraciones-y-costes) |
| `ChooseActivationCostBranch` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `TapLandForMana` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `ActivateManaSource` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `BackToManaPayment` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `UntapLandForMana` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `SpendPoolMana` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `UnspendPoolMana` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `TapForConvoke` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `CancelCast` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Cancelación por prompt](transmutation.md#cancelcast-revocación-del-paso-actual-no-del-envío) |
| `SubmitPayAmount` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `SubmitPhyrexianChoices` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `ChooseManaColor` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `PayManaAbilityMana` | Pago y cancelación de lanzamiento | C completo | I | — | — | — | [Pago](transmutation.md#pago-clasificación-desglosada-por-implementación-no-por-similitud-de-nombre); [Auditoría de yield, concesión y maná](transmutation.md#cp1--yield-concesión-y-decisiones-de-maná) |
| `MulliganDecision` | Inicio de partida y entre partidas | C completo | H | W parcial | — | — | [Inicio](transmutation.md#cp1--auditoría-estática-de-inicio-y-transición-de-match); solo Keep y descarte de elección encolada |
| `SubmitSideboard` | Inicio de partida y entre partidas | C completo | H | W parcial | — | — | [Inicio](transmutation.md#cp1--auditoría-estática-de-inicio-y-transición-de-match); transición BO3, no retry |
| `ChoosePlayDraw` | Inicio de partida y entre partidas | C completo | H | W parcial | — | — | [Inicio](transmutation.md#cp1--auditoría-estática-de-inicio-y-transición-de-match); transición BO3, no retry |
| `ChooseStartingPlayer` | Inicio de partida y entre partidas | C completo | H | — | — | — | [Inicio](transmutation.md#cp1--auditoría-estática-de-inicio-y-transición-de-match) |
| `ChooseDrawStepPlayer` | Inicio de partida y entre partidas | C completo | H | — | — | — | [Inicio](transmutation.md#cp1--auditoría-estática-de-inicio-y-transición-de-match) |
| `ChooseMeldPair` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseEntryAttackTarget` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ArrangeLibraryTop` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `SelectCards` | Elecciones, selección y resolución | C completo | I | — | — | — | [Recorridos previos](cp1-selection-audit.md); [matriz de pago, descarte y movimientos](cp1-select-cards-work.md) |
| `SelectCoinFlips` | Elecciones, selección y resolución | C completo | I | — | — | — | [Azar y dungeon](transmutation.md#cp1--resultados-de-azar-y-decisiones-de-dungeon) |
| `SelectDieRolls` | Elecciones, selección y resolución | C completo | I | — | — | — | [Azar y dungeon](transmutation.md#cp1--resultados-de-azar-y-decisiones-de-dungeon) |
| `ChooseOutsideGameCards` | Elecciones, selección y resolución | C completo | I | — | — | — | [Auditoría estática y límite de suspensión](cp1-selection-audit.md#chooseoutsidegamecards-auditoría-estática-cerrada-con-límites-de-suspensión) |
| `SelectTargets` | Elecciones, selección y resolución | C completo | I | — | — | — | [Seis rutas, límites y custodios](cp1-select-targets-audit.md) |
| `ChooseTarget` | Elecciones, selección y resolución | C completo | I | — | — | — | [Matriz de ramas y límites estáticos](cp1-targets-audit.md#matriz-de-cierre-de-choosetarget-posterior-a-b88f111) |
| `ChoosePair` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseReplacement` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseReplacementAndRemember` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseEntryController` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `OrderTriggers` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `OrderCostReductions` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseOption` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `SubmitVoteCandidate` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `SubmitSpellbookDraft` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `SubmitPilePartition` | Elecciones, selección y resolución | C parcial | I | — | — | — | [Recorridos y continuaciones pendientes](cp1-selection-audit.md) |
| `ChoosePile` | Elecciones, selección y resolución | C parcial | I | — | — | — | [Recorridos y continuaciones pendientes](cp1-selection-audit.md) |
| `ChooseBranch` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `SubmitLifeRedistribution` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseDamageSource` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `SelectModes` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `DecideOptionalCost` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `RespondToSpliceOffer` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `ChooseAdventureFace` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `ChooseModalFace` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `ChooseAlternativeCast` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `ChooseCastingVariant` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `KeepAllCopyTargets` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChoosePermanentTypeSlot` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `CastSpellForFree` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `CastSpellAsMiracle` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `CastSpellAsMadness` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `CastSpellAsSneak` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `CastSpellAsWebSlinging` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `ActivateNinjutsu` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `DecideOptionalEffect` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseResolutionOptionalPaymentBranch` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `DecideOptionalEffectAndRemember` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `PayUnlessCost` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseUnlessCostBranch` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseRingBearer` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseLegend` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseBattleProtector` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseSecretAgendaNames` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `DiscoverChoice` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `GraveyardPaidCastChoice` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `CascadeChoice` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `RippleChoice` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `FreeCastWindowChoice` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `ChooseTopOrBottom` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseMutateMergeSide` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `CipherEncode` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Ruta de reemplazo y límite condicional](cp1-selection-audit.md#familia-cipher-recorrido-estático-cerrado-no-certificado-por-ejecución) |
| `ChooseClashOpponent` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `ChooseZoneOpponentChooser` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `ChoosePileOpponent` | Elecciones, selección y resolución | C parcial | I | — | — | — | [Recorridos y continuaciones pendientes](cp1-selection-audit.md) |
| `ChooseAnnouncingOpponent` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `ChooseGiftRecipient` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `ChooseAssistPlayer` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `CommitAssistPayment` | Elecciones, selección y resolución | C completo | I | — | — | — | [Ofertas y elección de participantes](cp1-offers-player-election-audit.md) |
| `DistributeAmong` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseRemoveCounterCostDistribution` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseCounterMoveDistribution` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseCountersToRemove` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `RetargetSpell` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `LearnDecision` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `ChooseDungeon` | Elecciones, selección y resolución | C completo | I | — | — | — | [Azar y dungeon](transmutation.md#cp1--resultados-de-azar-y-decisiones-de-dungeon) |
| `ChooseDungeonRoom` | Elecciones, selección y resolución | C completo | I | — | — | — | [Azar y dungeon](transmutation.md#cp1--resultados-de-azar-y-decisiones-de-dungeon) |
| `ChooseSpecializeColor` | Elecciones, selección y resolución | P | — | — | — | — | Contrato individual pendiente |
| `UnlockRoomDoor` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseRoomDoor` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `SelectCategoryPermanents` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseKeptCreatures` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseKeptPermanents` | Elecciones, selección y resolución | C completo | R2 | — | — | — | [Selecciones y relaciones](transmutation.md#cp1--selección-de-permanentes-y-relaciones-durante-la-resolución); [Control semántico](transmutation.md#cp1--control-semántico-del-lote-bcd4c6c) |
| `ChooseX` | Elecciones, selección y resolución | C completo | I | — | — | — | [Anuncios, variantes y activación](cp1-casting-announcement-audit.md) |
| `CastPreparedCopy` | Elecciones, selección y resolución | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `CastParadigmCopy` | Elecciones, selección y resolución | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
| `PassParadigmOffer` | Elecciones, selección y resolución | C completo | I | — | — | — | [Auditoría de anuncios y copias](transmutation.md#cp1--anuncios-de-prioridad-y-copias) |
