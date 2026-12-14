/**
 * Calibration texts for the English check. Every `english` sample is ordinary English of a kind a
 * private document contains (memo headers, lists, headings, figures, legal wording). Every `other`
 * sample is not English. `looksEnglish` must pass all of the first and refuse all of the second.
 */

export const english: Record<string, string> = {
  'formal memo with a header and terse sections': `MEMORANDUM
TO: Board of Directors
FROM: Office of the Chief Financial Officer
DATE: 14 December 2026
RE: Revised terms, Project Harbor

1. Background
Terms revised after the second round of diligence. Seller has accepted exclusivity until 20 January.

2. Financial position
Net debt reduced to $12.4 million. Working capital target agreed at $6.1 million. Capex plan unchanged.

3. Risks
Customer concentration remains high. Two key contracts expire in Q3. Insurance review pending.

4. Next steps
Counsel to circulate the draft agreement by Friday. Board vote scheduled for 19 December. Approval needed from the lenders before signing.`,

  'bullet list of action items': `Action items from Monday's call:
- Send the signed engagement letter to legal by Friday
- Finalise vendor shortlist and share with procurement
- Book the offsite for the first week of March
- Update the risk register with the new supplier findings
- Ask finance for the revised forecast before the board pack goes out
- Confirm who is presenting the integration plan
- Chase the auditors for the draft opinion
- Review the lease terms for the second site
* Agree owners and dates for every item above
* Circulate these notes to everyone on the working group`,

  'all-caps headings with short lines': `CONFIDENTIAL
PROJECT HARBOR: STATUS UPDATE
SUMMARY
Offer accepted. Exclusivity runs to 20 January.
FINANCIALS
Revenue of $48.2M, up 11% on last year. EBITDA at 17.9%.
OPEN ITEMS
Lender consent. Environmental report. Key customer call.
TIMELINE
Draft agreement this week. Signing targeted before year end.
CONTACTS
Deal lead: Maria Okafor. Counsel: Hollis & Grant.
NEXT UPDATE
Friday at noon.`,

  'finance KPI text, numbers heavy': `Q3 results. Revenue $48.2M (+11% YoY). Gross margin 41.3%, up 120 bps. EBITDA $8.6M, margin 17.9%. Operating cash flow $6.1M. Net debt $12.4M, leverage 1.4x. Backlog $63M, book-to-bill 1.12. Headcount 412 (+23). Capex $2.2M vs plan $2.5M. DSO 47 days (Q2: 52). Inventory turns 5.8x. Churn 3.1%. NPS 44. ARPU $1,830. Guidance FY26 revenue $190M to $196M, EBITDA margin 17% to 18%. Free cash flow conversion 71%. Bad debt 0.4% of sales. Order intake $52.7M (+9%). Win rate 31%. Average deal size $214K. Pipeline $140M, coverage 3.1x.`,

  'legal clause': `The Seller shall indemnify the Buyer against any loss arising from a breach of the warranties set out in this Agreement, provided that the Buyer gives written notice of the claim within twelve months of the Completion Date. The liability of the Seller under this clause shall not exceed the purchase price, and no claim may be made for a loss that has been recovered from any other source. Nothing in this clause limits the liability of either party for fraud.`,

  'ordinary prose': `The committee reviewed the proposal and found the approach sound. However, the staff report raised several concerns about delivery, and the members asked for more detail on the schedule. We believe that the plan is realistic given the resources that are available, but the supplier has not yet confirmed the dates. The crew will meet daily in order to track progress against the plan, and the director thinks that the new layout will help everyone on site.`,

  'plain short email': `Hi Sam, thanks for sending the draft over. I have read it twice and I think the second section needs more work, because the numbers in the table do not match the ones in the text. Could you check them before Thursday? If you can, send me the updated file and I will pass it to Priya. Thanks again for your help with this.`,

  'technical note': `The service reads each request from the queue, validates the payload against the schema, and writes the result to the store. If validation fails, the request is moved to a dead letter queue and an alert is raised. Retries use exponential backoff with a cap of five minutes. All writes are idempotent, so a request that is delivered twice has no effect on the data. Metrics are exported every ten seconds.`,

  'English memo with foreign names and a quote': `Project Harbor: partner update. We met Société Générale and Deutsche Bank on Tuesday to review the financing. Their lead, Jean-Luc Moreau, said that the board in Paris wants "une réponse claire avant la fin de l'année" and that the bank will not move without it. Our advisers, Müller & Associés, think the terms are fair, but they have asked us to confirm the covenant package before the lenders sign. We will send the revised draft to Zürich on Friday, and Ibrahim will call the team in São Paulo to explain the schedule. If the answer from Madrid is yes, we can close in January.`,
};

export const other: Record<string, string> = {
  french: `Le comité a examiné la proposition et a conclu que l'approche était solide. Les membres ont demandé plus de détails sur le fournisseur, l'entrepôt et le transporteur. Le personnel a dit que le travail se poursuivra pendant le trimestre et que les résultats seront présentés au conseil. Le responsable pense que la méthode est bonne et que l'équipe peut la livrer à temps. Tout le monde a accepté de se réunir le mois prochain pour vérifier les progrès par rapport au plan.`,

  german: `Der Ausschuss hat den Vorschlag geprüft und festgestellt, dass der Ansatz solide ist. Die Mitglieder baten um mehr Einzelheiten über den Lieferanten, das Lager und den Spediteur. Das Personal sagte, dass die Arbeit während des Quartals fortgesetzt wird und dass die Ergebnisse dem Vorstand vorgelegt werden. Der Leiter glaubt, dass die Methode gut ist und dass das Team sie rechtzeitig liefern kann. Alle waren damit einverstanden, sich im nächsten Monat zu treffen, um die Fortschritte zu überprüfen.`,

  spanish: `El comité examinó la propuesta y concluyó que el enfoque es sólido. Los miembros pidieron más detalles sobre el proveedor, el almacén y el transportista. El personal dijo que el trabajo continuará durante el trimestre y que los resultados se presentarán a la junta. El responsable piensa que el método es bueno y que el equipo puede entregarlo a tiempo. Todos acordaron reunirse el mes próximo para comprobar los avances respecto al plan.`,

  italian: `Il comitato ha esaminato la proposta e ha concluso che l'approccio è solido. I membri hanno chiesto maggiori dettagli sul fornitore, sul magazzino e sul trasportatore. Il personale ha detto che il lavoro continuerà durante il trimestre e che i risultati saranno presentati al consiglio. Il responsabile ritiene che il metodo sia buono e che la squadra possa consegnarlo in tempo. Tutti hanno accettato di incontrarsi il mese prossimo per verificare i progressi rispetto al piano.`,

  danish: `Udvalget har gennemgået forslaget og konkluderet, at fremgangsmåden er solid. Medlemmerne bad om flere oplysninger om leverandøren, lageret og transportøren. Medarbejderne sagde, at arbejdet vil fortsætte i løbet af kvartalet, og at resultaterne vil blive fremlagt for bestyrelsen. Lederen mener, at metoden er god, og at holdet kan levere den til tiden. Alle var enige om at mødes igen i næste måned for at følge op på fremskridtene i forhold til planen.`,

  dutch: `De commissie heeft het voorstel bekeken en geconcludeerd dat de aanpak degelijk is. De leden vroegen om meer details over de leverancier, het magazijn en de vervoerder. Het personeel zei dat het werk tijdens het kwartaal zal doorgaan en dat de resultaten aan de raad zullen worden voorgelegd. De leider denkt dat de methode goed is en dat het team haar op tijd kan opleveren. Iedereen stemde ermee in om volgende maand bijeen te komen om de voortgang ten opzichte van het plan te controleren.`,

  arabic: `قامت اللجنة بمراجعة الاقتراح وخلصت إلى أن النهج سليم. وطلب الأعضاء مزيدا من التفاصيل حول المورد والمستودع وشركة النقل. وقال الموظفون إن العمل سيستمر خلال الربع وإن النتائج ستعرض على المجلس. ويرى المسؤول أن الطريقة جيدة وأن الفريق يستطيع تسليمها في الوقت المحدد. واتفق الجميع على الاجتماع مرة أخرى في الشهر المقبل لمراجعة التقدم مقارنة بالخطة.`,

  russian: `Комитет рассмотрел предложение и пришёл к выводу, что подход разумен. Члены комитета попросили больше подробностей о поставщике, складе и перевозчике. Сотрудники сказали, что работа продолжится в течение квартала и что результаты будут представлены совету. Руководитель считает, что метод хорош и что команда сможет поставить его вовремя. Все согласились встретиться снова в следующем месяце, чтобы проверить ход работ по сравнению с планом.`,

  'mostly Spanish with an English header': `CONFIDENTIAL MEMO: Board update
El comité examinó la propuesta y concluyó que el enfoque es sólido, pero pidió más detalles sobre el proveedor y el almacén antes de aprobar el presupuesto. El personal dijo que el trabajo continuará durante el trimestre. Los miembros acordaron reunirse el mes próximo para comprobar los avances. El responsable piensa que el método es bueno y que el equipo puede entregarlo a tiempo, siempre que los proveedores confirmen las fechas de entrega acordadas con la empresa.`,

  'french, colloquial with on': `On a examiné le coût de la main-d'œuvre et on pense que le budget tient. On prévoit de recruter en janvier, et on a déjà reçu trois offres. La main-d'œuvre qualifiée reste rare, mais on peut former les équipes. On a aussi revu le plan de formation, et on le présentera au conseil. Si on signe vendredi, on pourra commencer le chantier en février. On attend encore la réponse de la banque, et on relancera lundi. On garde une marge, et on suivra les dépenses chaque mois.`,

  'portuguese memo': `As equipas reuniram-se na segunda-feira e analisaram o orçamento da obra. Os custos de mão de obra subiram, mas o prazo de entrega mantém-se. A direção pediu mais detalhes sobre os fornecedores e sobre as condições do contrato. Se a proposta for aprovada pelo conselho, as obras começam em fevereiro. Todos os membros concordaram que os riscos são pequenos e que a margem é suficiente. Até ao final do mês, as equipas vão apresentar um relatório com os resultados.`,

  'polish memo': `Zespół spotkał się w poniedziałek i omówił budżet projektu. To dobra wiadomość, że koszty nie wzrosły, ale terminy są nadal napięte. Zarząd poprosił o więcej szczegółów na temat dostawców i warunków umowy. Jeśli rada zatwierdzi propozycję, prace rozpoczną się w lutym. Wszyscy zgodzili się, że ryzyko jest niewielkie i że marża jest wystarczająca. Na koniec miesiąca przedstawimy raport, w którym opiszemy postępy.`,

  'czech memo': `Tým se sešel v pondělí a probral rozpočet projektu. Je to dobrá zpráva, že náklady nevzrostly, ale termíny jsou stále napjaté. Vedení požádalo o více podrobností o dodavatelích a o podmínkách smlouvy. Pokud rada návrh schválí, práce začnou v únoru. Všichni souhlasili, že riziko je malé a že marže je dostatečná. Na konci měsíce předložíme zprávu, ve které popíšeme pokrok.`,

  'finnish memo': `Tiimi kokoontui maanantaina ja kävi läpi hankkeen budjetin. On hyvä uutinen, että kustannukset eivät nousseet, mutta aikataulu on edelleen tiukka. Johto pyysi lisätietoja toimittajista ja sopimuksen ehdoista. Jos hallitus hyväksyy ehdotuksen, työt alkavat helmikuussa. Kaikki olivat yhtä mieltä siitä, että riski on pieni ja että kate on riittävä. Kuun lopussa esitämme raportin, jossa kerromme edistymisestä.`,

  'dutch, colloquial': `We hebben het budget vandaag even doorgenomen en het ziet er best goed uit. Het is wel zo dat we nog even moeten wachten op de offerte van de leverancier. Ik denk dat we volgende week wel kunnen beslissen, maar dat hangt ervan af wat de bank zegt. Als het goed is, kunnen we dan in februari beginnen. Iedereen vond het een prima plan, dus we gaan er ook gewoon mee verder. Ik stuur jullie nog even een mailtje met de cijfers.`,

  'german, colloquial': `Also, wir haben das Budget heute noch einmal durchgesprochen und es sieht ganz gut aus. Ich denke, dass wir nächste Woche entscheiden können, aber das hängt davon ab, was die Bank sagt. Wenn es klappt, werden wir im Februar anfangen. Alle fanden den Plan gut, also machen wir einfach weiter. Ich schicke euch noch eine kurze Mail mit den Zahlen, damit ihr auch wisst, wie es aussieht. Es wird wohl nicht lange dauern.`,
};
