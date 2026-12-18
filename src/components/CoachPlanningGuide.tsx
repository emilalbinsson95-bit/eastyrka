import { ArrowDown, Check, ChevronDown, ClipboardList, UserPlus } from "lucide-react";
import { useRef } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

type GuideStep = { title: string; text: string; choices?: { label: string; text: string }[] };

const existingSteps: GuideStep[] = [
  { title: "Läs utfallet", text: "Jämför planerat med genomfört: vikt, reps, RPE, missade set och teknik. Väg ihop belastning, EAk, styrkeutveckling och dagsform." },
  { title: "Kontrollera förutsättningarna", text: "Se över basvärden, träningsdagar, passlängd, återhämtning och datum. Håll sumomark och konventionell mark separerade." },
  { title: "Välj mål och mall", text: "Utgå från vad atleten behöver, inte från vilken mall som ger mest träning.", choices: [
    { label: "Nära tävling", text: "Välj tävlingsankrad toppning i stället för ett vanligt arbetsblock." },
    { label: "Vanlig arbetsperiod", text: "Välj balanserad träning eller fokus på ett lyft. Anpassa dagar och arbetsveckor." },
  ] },
  { title: "Bestäm progressionen", text: "Vanlig RPE-stegring är standard. Push, procent och setprotokoll ska vara medvetna coachval.", choices: [
    { label: "Vanlig RPE", text: "Exempel: 7 → 7,5 → 8 → 8,5 över fyra arbetsveckor. Varianter kan nå 8; alla pass ska inte vara lika hårda." },
    { label: "Push", text: "Spara lyftval i Push-set · coachval och välj Använd push i detta block. Ett fast mål-RPE är inte en stigande RPE-våg." },
    { label: "Procent", text: "Följ procentordinationen och eventuellt RPE-tak. Lägg inte till push-instruktioner på vanliga procentpass." },
  ] },
  { title: "Skapa och granska utkastet", text: "Läs alla veckor: set, reps, RPE, kg, övningsordning och datum. Kontrollera dos per lyft, passlängd, fördelning och krockar." },
  { title: "Rimlig dos och återhämtning?", text: "Om inte: justera utkastet och granska igen. Hög belastning ensam betyder inte att avlastning behövs." },
  { title: "Publicera och följ upp", text: "Publicera vald vecka. Läs Så gick förra veckan före nästa publicering och välj om vikterna ska behållas eller sänkas." },
  { title: "Tillbaka till utfallet", text: "Följ faktisk RPE, teknik, EAk och belastning. Anpassa nästa vecka efter ett mönster, inte efter ett enstaka dåligt set." },
];

const newSteps: GuideStep[] = [
  { title: "Lär känna atleten", text: "Samla mål, träningsbakgrund, tidigare program och resultat. Fråga om möjliga träningsdagar, tid per pass och utrustning." },
  { title: "Bedöm vad som behövs", text: "Kontrollera teknikfilmer, RPE-vana, marklyftsstans och begränsningar. Ny hos coachen är inte samma sak som träningsnybörjare.", choices: [
    { label: "Erfaren och redo", text: "Använd tillförlitliga resultat och filmer. Vid behov kan coachen välja Startvecka — filmade maxtreor." },
    { label: "Nybörjare eller osäker teknik", text: "Börja med hanterbara vikter och teknikarbete. Välj inte automatiskt ett RPE 10-test." },
  ] },
  { title: "Bedöm basvärden", text: "Coachen bedömer filmer och loggar. En maxtrea ger ett uppskattat max, inte ett automatiskt tävlingsbasvärde. Sätt motiverade startvärden." },
  { title: "Välj ett enkelt arbetsblock", text: "Välj realistiska dagar, hanterbar dos och tydliga övningar. Två korta pass kan motivera helkroppsmallen. Vanlig progression först, push som separat coachval." },
  { title: "Granska och publicera första veckan", text: "Kontrollera vikter, teknikmål, passlängd och att atleten förstår vad som ska loggas. RPE 8,5 är en möjlighet, inte ett krav i första blocket." },
  { title: "Följ upp tidigt", text: "Bedöm faktisk ansträngning, teknik och återhämtning. En vecka räcker inte för att fastställa långsiktig volymtolerans." },
  { title: "Tillräckligt underlag och rimlig dos?", text: "Om inte: anpassa och samla fler loggar och filmer. Om ja: stegra kommande veckor efter coachens bedömning." },
  { title: "Välj tillval när de behövs", text: "Överväg push och andra protokoll först när de fyller ett syfte och atleten kan logga vikt, reps och RPE tillförlitligt." },
];

function Workflow({ title, steps }: { title: string; steps: GuideStep[] }) {
  return (
    <ol aria-label={title} className="space-y-0">
      {steps.map((step, index) => (
        <li key={step.title}>
          {index > 0 && <div className="flex justify-center py-2 text-muted-foreground"><ArrowDown className="size-4" aria-hidden="true" /></div>}
          <div className="rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-semibold text-primary" aria-hidden="true">{index + 1}</span>
              <div className="min-w-0 space-y-2">
                <h4 className="font-semibold text-foreground">{step.title}</h4>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </div>
            {step.choices && <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {step.choices.map((choice) => <div key={choice.label} className="rounded-lg border border-dashed bg-muted/40 p-3">
                <p className="text-xs font-semibold text-foreground">{choice.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{choice.text}</p>
              </div>)}
            </div>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function GuideDetails({ title, children }: { title: string; children: React.ReactNode }) {
  return <details className="group rounded-xl border bg-card">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-4 font-semibold focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
      {title}<ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div className="space-y-3 px-4 pb-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
  </details>;
}

export function CoachPlanningGuide() {
  const existingGuide = useRef<HTMLDetailsElement>(null);
  const newGuide = useRef<HTMLDetailsElement>(null);
  return (
    <section aria-labelledby="planning-guide-title" data-testid="coach-planning-guide" className="space-y-5">
      <Card className="overflow-hidden border-primary/20">
        <CardHeader className="gap-3">
          <span className="font-mono text-xs uppercase tracking-wider text-primary">Coachguide · styrkelyft</span>
          <h2 id="planning-guide-title" className="text-xl font-semibold tracking-tight sm:text-2xl">Från underlag till nytt träningsschema</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">Börja med vad atleten har gjort och vad som behövs nu. Mallen är ett förslag — coachen bestämmer dosen och vad som publiceras.</p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            {[['Underlag', 'Loggar, teknik, basvärden och vardag.'], ['Utkast', 'Rätt mål, rimlig dos och tydlig progression.'], ['Uppföljning', 'Granska utfallet innan nästa vecka.']].map(([title, text]) => <div key={title} className="rounded-lg bg-muted/60 p-3"><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p></div>)}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <a href="#existing-athlete-guide" onClick={() => { if (existingGuide.current) existingGuide.current.open = true; }} className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
          <ClipboardList className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span><span className="block font-semibold">Befintlig atlet</span><span className="mt-1 block text-xs text-muted-foreground">Bygg nästa block från senaste utfallet.</span></span>
        </a>
        <a href="#new-athlete-guide" onClick={() => { if (newGuide.current) newGuide.current.open = true; }} className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
          <UserPlus className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <span><span className="block font-semibold">Ny atlet</span><span className="mt-1 block text-xs text-muted-foreground">Bedöm först och välj en hanterbar start.</span></span>
        </a>
      </div>

      <details ref={existingGuide} id="existing-athlete-guide" className="group scroll-mt-6 rounded-xl border bg-muted/30" open>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-5 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <h3 className="text-base font-semibold">Nytt block för en befintlig atlet</h3><ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-4 px-3 pb-4 sm:px-5">
          <Workflow title="Flödesschema för befintlig atlet" steps={existingSteps} />
          <p className="rounded-lg bg-primary/5 p-4 text-sm leading-relaxed"><b>Coachen fattar beslutet.</b> Vid hög belastning tillsammans med upprepat styrketapp, flera påverkade lyft eller sämre dagsform som stöd: överväg avlastning. Vid tunt underlag: lättare pass och ny bedömning. Ingen automatisk avlastningsvecka läggs in i nya block.</p>
        </div>
      </details>

      <details ref={newGuide} id="new-athlete-guide" className="group scroll-mt-6 rounded-xl border bg-muted/30">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-5 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <h3 className="text-base font-semibold">Första schemat för en ny atlet</h3><ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-4 px-3 pb-4 sm:px-5">
          <Workflow title="Flödesschema för ny atlet" steps={newSteps} />
          <p className="rounded-lg bg-primary/5 p-4 text-sm leading-relaxed"><b>Startveckan är ett coachval.</b> Mallen omfattar en vecka, 2–4 dagar, med filmade maxtreor på RPE 10 i tävlingslyften och powerbuilding runtom. Använd lämplig säkerhetsutrustning och passning. Vid smärta eller osäker teknik: bedöm och anpassa först, inte maxa igenom problemet.</p>
        </div>
      </details>

      <div className="space-y-3">
        <GuideDetails title="Basvärden: tävlingsresultat eller uppskattat max?">
          <p>Senaste tävlingens bästa godkända enrepsresultat blir basvärdet när resultaten sparas, även när det är lägre än det gamla. Sumo och konventionell mark hålls separerade.</p>
          <p>Uppskattningar från RPE och flera reps kräver fortfarande coachens beslut. EAk-signaler är underlag, inte automatiska ändringar av basvärden eller program. Sparade program ändras inte automatiskt av nya basvärden.</p>
        </GuideDetails>
        <GuideDetails title="Progression: RPE, push och procent">
          <p><b className="text-foreground">Vanlig RPE:</b> kontrollera både ansträngning och slutvikter vecka för vecka. Avrundning kan ge samma kg trots högre RPE. Den vanliga veckovisa ökningen av viktförslag på 1,5 % är en separat mekanism från Push-set; kontrollera särskilt långa block.</p>
          <p><b className="text-foreground">Push med RPE-start:</b> första setet görs på startvikten. Senare set kan höjas, behållas eller sänkas mot mål-RPE. Genomförda huvudset ger underlag för nästa startvikt. Push i fast procent behåller samma vikt mellan huvudseten, med RPE-tak som säkerhet.</p>
          <p><b className="text-foreground">Procent:</b> följ ordinationen, inte uppmaningen att höja bara för att det känns lätt. Procenttrappa och push används inte på samma lyft. Att öppna push-inställningarna aktiverar ingenting.</p>
          <p>Setprotokoll, byggövningar och tunga singlar väljs av coachen. Lägg bara till dem när de fyller ett tydligt syfte.</p>
        </GuideDetails>
        <GuideDetails title="Mall och volym: välj det som går att genomföra">
          <p>Standard powerlifting är en utgångspunkt för balanserad utveckling. En fokusmall kan passa ett särskilt lyft. Vid två korta pass finns helkroppsmallen; för löpare finns Löparstyrka, där löpningen har prioritet.</p>
          <p>Jämför med genomförda vanliga arbetsveckor, inte bara toppning eller avlastning. Kontrollera frekvens, set per lyft och passlängd. En rimlig veckosumma kan dölja ett för långt pass.</p>
          <p>Svagpunktsövningar ska ha ett syfte, inte bara läggas ovanpå allt annat. En nybörjares första block ska inte testa hur mycket trötthet personen kan tåla.</p>
        </GuideDetails>
      </div>

      <Card>
        <CardHeader><h3 className="font-semibold">Innan du publicerar</h3></CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm">
            {[
              "Mål, tävlingsdatum, träningsdagar och basvärden är kontrollerade.",
              "Alla veckors set, reps, RPE och slutvikter är rimliga för atleten.",
              "Övningsordning, marklyftsstans, passlängd och krockar är granskade.",
              "Push, protokoll och tunga singlar är avsiktliga val, inte oavsiktliga tillägg.",
              "Senaste utfallet och varningarna är lästa; coachen har valt vad som ska ändras.",
              "Atleten vet vad som ska göras, filmas och loggas.",
            ].map((item) => <li key={item} className="flex items-start gap-3"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /><span>{item}</span></li>)}
          </ul>
          <p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">Guiden gäller främst styrkelyft. Den hjälper coachen att välja — den ändrar inga program och är inte ett krav att alla atleter ska träna på samma nivå.</p>
        </CardContent>
      </Card>
    </section>
  );
}