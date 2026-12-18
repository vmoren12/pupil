# Mètode i fórmules

Com calcula PUPIL cada resultat, què vol dir i quins límits té. Les obres citades són al final.

## Abans de llegir les xifres

- Cap índex no substitueix mirar la gràfica. Els números ajuden a descriure el que s’hi veu.
- Dues coses que passen juntes no tenen per què ser causa i efecte.
- Amb poques sessions o pocs episodis, qualsevol resultat pot canviar molt amb una dada més. PUPIL ho avisa.
- Quan un resultat no es pot calcular, surt un guió. No és un zero.

## Mesures bàsiques

| Mesura            | Com es calcula                                                           |
| ----------------- | ------------------------------------------------------------------------ |
| Vegades per minut | Nombre d’episodis dividit pel temps observat, en minuts                  |
| % del temps       | Suma de les durades dividida pel temps observat, per 100                 |
| Latència          | Temps des de l’inici de la sessió fins al primer episodi                 |
| Entre episodis    | Temps des del final d’un episodi fins a l’inici del següent              |
| % d’intervals     | Intervals amb la conducta dividits pels intervals vàlids, per 100        |
| % d’alumnes       | Mitjana dels alumnes que fan la conducta dividida pels presents, per 100 |

El temps en pausa i els intervals descartats no hi compten. Amb el mètode focal per torns, el temps observat de cada alumne és només el dels seus torns. Quan s’observen diversos alumnes alhora i no se’n tria cap, el % del temps és la mitjana dels alumnes que tenen algun registre de la conducta.

En ajuntar sessions, les taxes i els percentatges es ponderen pel temps observat o pel nombre d’intervals: una sessió de 40 minuts pesa més que una de 10. La desviació estàndard és la mostral, amb n − 1.

### Els mètodes per intervals són estimacions

L’interval parcial tendeix a sobreestimar el temps real de la conducta i l’interval total, a subestimar-lo. El mostreig momentani no té un biaix sistemàtic, però és poc precís amb conductes breus o poc freqüents (Powell i altres, 1977). Per això PUPIL no barreja a la mateixa gràfica sessions fetes amb protocols diferents.

## Evolució i fases

Cada punt és una sessió, per ordre de data. Les fórmules fan servir l’ordre de les sessions, no els dies que hi ha entre l’una i l’altra.

**Nivell.** La mediana de la fase, que no es mou per una sola sessió estranya.

**Tendència.** El pendent de Theil-Sen: la mediana dels pendents de tots els parells de sessions (Sen, 1968). Amb el mode expert hi ha també el _split-middle_, la línia que passa per les medianes de les dues meitats de la fase.

**Estabilitat.** Percentatge de sessions dins del ±25 % de la mediana. Es considera estable a partir del 80 % (Lane i Gast, 2014). Si la mediana és a prop de zero, el marge és tan estret que la fase pot semblar inestable sense ser-ho.

### Comparar línia de base (A) i intervenció (B)

Es compara cada fase A amb la fase B que la segueix. Segons la conducta, millorar vol dir pujar o baixar; tots els índexs estan orientats perquè un valor alt vulgui dir millora.

| Índex       | Com es calcula                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| NAP         | Es compara cada sessió de A amb cada sessió de B. És la part de parelles en què B és millor; un empat compta mitja |
| PND         | Percentatge de sessions de B millors que la millor de A                                                            |
| PEM         | Percentatge de sessions de B millors que la mediana de A                                                           |
| Tau-U       | (Parelles en què B millora − parelles en què empitjora − tendència prèvia de A) / nombre de parelles               |
| Immediatesa | Mitjana de les tres primeres sessions de B menys la de les tres últimes de A                                       |

**NAP** (Parker i Vannest, 2009). Un valor de 0,5 és el que sortiria per atzar i 1 vol dir que cap sessió no s’encavalca. Orientativament, fins a 0,65 l’efecte és petit; de 0,66 a 0,92, mitjà, i a partir de 0,93, gran. L’interval del 90 % es calcula amb el mètode 5 de Newcombe (2006). Suposa sessions independents, i les d’un mateix alumne no ho són del tot: l’interval real acostuma a ser més ample.

**Tau-U** (Parker i altres, 2011). Descompta la millora que ja hi havia abans d’intervenir. Pot superar l’1 o baixar de −1 quan la línia de base té una tendència forta en sentit contrari.

**PND** depèn d’una sola sessió, la millor de A. Si la línia de base ja toca el mínim o el màxim possible, no pot detectar cap millora.

PUPIL avisa quan hi ha menys de tres sessions en una fase, quan la línia de base no és estable i quan ja millorava abans de començar. Un disseny AB mostra un canvi, però no en demostra la causa: per això cal retirar i tornar a introduir la intervenció, o començar-la en moments diferents amb diversos alumnes o contextos (Kratochwill i altres, 2010).

## Anàlisi funcional descriptiva (ABC)

Per a cada antecedent i cada conseqüència es compara:

- P(x | conducta): en quina part dels episodis d’aquesta conducta surt.
- P(x | altres): en quina part dels episodis de les altres conductes surt.

Si les dues són semblants, el terme és habitual a l’aula i no té cap relació especial amb la conducta. Si la primera és clarament més alta, val la pena estudiar-ho. La diferència entre totes dues és l’espai de contingència (Vollmer i altres, 2001). Els episodis que no tenen anotat el terme no hi compten.

**Funció probable.** Cada conseqüència del protocol té una funció associada: atenció, evitació, accés a objectes o activitats, o sensorial. El perfil suma els episodis que apunten a cadascuna.

| Evidència | Condició                                             |
| --------- | ---------------------------------------------------- |
| Feble     | Menys de 10 episodis, o cap funció no arriba al 40 % |
| Moderada  | 10 episodis o més i una funció amb el 40 % o més     |
| Forta     | 20 episodis o més i una funció amb el 60 % o més     |

Aquests llindars són una regla pràctica de PUPIL per evitar conclusions precipitades. No provenen de cap estudi. El resultat és una hipòtesi per comentar amb l’equip: una anàlisi descriptiva pot assenyalar l’atenció només perquè a l’aula gairebé sempre hi ha algú que respon (Thompson i Iwata, 2007).

## Anàlisi seqüencial

Es compta quantes vegades una conducta B segueix una conducta A, amb el retard triat. Les seqüències no passen mai d’una sessió a l’altra ni d’un alumne a un altre.

**Freqüència esperada.** La que hi hauria si la segona conducta no depengués de la primera: total de la fila per total de la columna, dividit pel total. Quan no es compten les repeticions, la diagonal no pot existir i les esperades es calculen per ajust proporcional iteratiu (Bakeman i Quera, 2011).

**Residu ajustat (z).** z = (observada − esperada) / √(esperada × (1 − fila/total) × (1 − columna/total)) (Haberman, 1973). Sense les repeticions, la variància es corregeix perquè té en compte els zeros de la diagonal. Per sobre de 1,96, la transició passa més del que s’esperaria; per sota de −1,96, menys.

**Correcció per comparacions múltiples.** Una matriu de 8 conductes fa 56 proves i, sense corregir, unes quantes sortirien significatives per atzar. Per defecte s’aplica Benjamini-Hochberg (1995); Bonferroni és més estricta.

**Q de Yule.** Mida de l’associació, de −1 a 1. No depèn tant del nombre de registres com el residu.

**Repartiment a llarg termini.** Distribució estacionària d’una cadena de Markov de primer ordre. Suposa que cada conducta només depèn de l’anterior, i és una simplificació.

Cal un mínim de 30 transicions, i les caselles amb menys de 5 esperades són poc fiables. Els valors p suposen registres independents: llegeix-los com una manera d’ordenar les transicions, més que no pas com una prova.

## Acord entre observadors

Cada registre d’una persona s’aparella amb el més proper de l’altra, si és de la mateixa conducta i cau dins la tolerància. Els registres continus es divideixen en intervals de la mida triada per calcular els índexs per interval.

| Índex                 | Com es calcula                                                    |
| --------------------- | ----------------------------------------------------------------- |
| Total                 | Recompte més petit dividit pel més gran                           |
| Mitjana per interval  | Mitjana de la mateixa divisió, feta a cada interval               |
| Exacte per interval   | Intervals amb el mateix recompte, entre tots                      |
| Interval per interval | Intervals en què tots dos coincideixen que hi era o que no hi era |
| Només amb conducta    | Coincidències entre els intervals en què algú la va veure         |
| Només sense conducta  | Coincidències entre els intervals en què algú no la va veure      |
| Durada total          | Durada més curta dividida per la més llarga                       |
| Kappa                 | (Acord observat − acord per atzar) / (1 − acord per atzar)        |

El criteri és el 80 % d’acord interval per interval i, quan es pot calcular, una kappa de 0,60 o més (Cooper i altres, 2020; Cohen, 1960). El total sol sortir alt encara que les dues persones hagin vist coses diferents. Amb conductes poc freqüents, mira sobretot l’índex només amb conducta; amb conductes molt freqüents, el de només sense. La kappa pot ser baixa amb un acord alt quan la conducta hi és gairebé sempre o gairebé mai.

## Referències

- Bakeman, R., i Quera, V. (2011). _Sequential Analysis and Observational Methods for the Behavioral Sciences_. Cambridge University Press.
- Benjamini, Y., i Hochberg, Y. (1995). Controlling the false discovery rate. _Journal of the Royal Statistical Society, Series B_, 57, 289-300.
- Cohen, J. (1960). A coefficient of agreement for nominal scales. _Educational and Psychological Measurement_, 20, 37-46.
- Cooper, J. O., Heron, T. E., i Heward, W. L. (2020). _Applied Behavior Analysis_ (3a ed.). Pearson.
- Haberman, S. J. (1973). The analysis of residuals in cross-classified tables. _Biometrics_, 29, 205-220.
- Kratochwill, T. R., i altres (2010). _Single-case designs technical documentation_. What Works Clearinghouse.
- Lane, J. D., i Gast, D. L. (2014). Visual analysis in single case experimental design studies. _Neuropsychological Rehabilitation_, 24, 445-463.
- Newcombe, R. G. (2006). Confidence intervals for an effect size measure based on the Mann-Whitney statistic. Part 2. _Statistics in Medicine_, 25, 559-573.
- Parker, R. I., i Vannest, K. (2009). An improved effect size for single-case research: Nonoverlap of all pairs. _Behavior Therapy_, 40, 357-367.
- Parker, R. I., Vannest, K. J., Davis, J. L., i Sauber, S. B. (2011). Combining nonoverlap and trend for single-case research: Tau-U. _Behavior Therapy_, 42, 284-299.
- Powell, J., Martindale, B., Kulp, S., Martindale, A., i Bauman, R. (1977). Taking a closer look: Time sampling and measurement error. _Journal of Applied Behavior Analysis_, 10, 325-332.
- Sen, P. K. (1968). Estimates of the regression coefficient based on Kendall’s tau. _Journal of the American Statistical Association_, 63, 1379-1389.
- Thompson, R. H., i Iwata, B. A. (2007). A comparison of outcomes from descriptive and functional analyses of problem behavior. _Journal of Applied Behavior Analysis_, 40, 333-338.
- Vollmer, T. R., Borrero, J. C., Wright, C. S., Van Camp, C., i Lalli, J. S. (2001). Identifying possible contingencies during descriptive analyses of severe behavior disorders. _Journal of Applied Behavior Analysis_, 34, 269-287.
