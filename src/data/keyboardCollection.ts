import type { MelodyKeySignature, MelodyDefinition, MelodyEventDef, MelodyMeasureDef, NoteDuration } from './melodies';

type Level = 0 | 1 | 2;
type Score = [
  title: string, key: string, meter: '2/4' | '3/4' | '4/4' | '6/8',
  bpm: number, form: string, style: string, theme: string, answer: string, harmony: string
];

// Each pair of digits sketches the beginning and high/low point of a bar.
// 1 is the tonic, 8 the octave. Harmony uses scale degrees, one per bar.
// A lower-case key selects the relative minor of the indicated signature.
const easy: Score[] = [
['Żółty latawiec','C','4/4',80,'Aa','Piosenka','13355432','53646521','15641451'],
['Kołysanka dla kota','F','6/8',66,'ABa','Kołysanka','53543231','35658754','14362551'],
['Leśna poczta','G','2/4',92,'Aa','Marsz','15133224','53568765','15146451'],
['Ślady na śniegu','a','3/4',70,'ABa','Walc','35321243','56875431','16734151'],
['Poranek w sadzie','D','3/4',78,'Aa','Walc','13564532','65867542','16451251'],
['Mała przystań','d','4/4',68,'ABa','Ballada','53213453','65567853','14736551'],
['Dwa wróble','Bb','2/4',84,'Aa','Polka','31352543','65534532','11561451'],
['W świetle latarni','e','6/8',72,'ABa','Miniatura','12343215','58564321','13451451'],
['Malinowy szlak','A','4/4',86,'Aa','Pop','35655643','87566532','15641541'],
['Taniec kropli','g','3/4',84,'ABa','Walc','51324542','65678352','17653451'],
['Ostatni tramwaj','C','2/4',94,'Aa','Marsz','15312435','57865432','14152551'],
['Łódka z papieru','Eb','6/8',76,'ABa','Barkarola','31546543','56789865','16453451'],
['Wieczorny dzwonek','b','4/4',64,'Aa','Ballada','54531232','34658754','16751651'],
['Karuzela na rynku','F','3/4',96,'ABa','Walc','13586545','68535421','14513451'],
['Wyprawa po skarb','D','2/4',100,'Aa','Marsz','35312452','55648763','15142551'],
['Zielona polana','G','4/4',76,'ABa','Pastorałka','13156532','65543521','14651251'],
['Miedziany księżyc','c','6/8',68,'Aa','Nokturn','53453213','36875643','16374151'],
['Błękitny rower','E','2/4',90,'ABa','Polka','13325435','65356785','11564151'],
['Spacer po Pradze','A','3/4',82,'Aa','Walc','35687654','56354532','15632551'],
['Senny zegar','a','4/4',60,'ABa','Miniatura','32315432','56756842','17453651'],
['Ptasie echo','Ab','6/8',74,'Aa','Piosenka','15315653','86564321','14156451'],
['Srebrzysta mgła','f','3/4',72,'ABa','Walc','31543212','46568754','14736551'],
['Wakacyjny pociąg','Bb','4/4',88,'Aa','Pop','56531325','57856543','15642551'],
['Mysie kroki','e','2/4',96,'ABa','Scherzo','13213542','56435678','17163451'],
['Pod lipami','F','3/4',86,'Aa','Walc','53565431','34658765','16451551'],
['Sekretna wyspa','d','6/8',70,'ABa','Barkarola','15342315','67856531','14653751'],
['Ciepły wiatr','C','4/4',84,'Aa','Ballada','35456531','87564352','14362551'],
['Święto balonów','Eb','2/4',98,'ABa','Marsz','51563524','68654321','15162451'],
['Cichy dziedziniec','g','4/4',66,'Aa','Miniatura','31321254','56547865','16734151'],
['Strumień w ogrodzie','G','6/8',80,'ABa','Pastorałka','13535465','87685432','13451651'],
];

const medium: Score[] = [
['Po drugiej stronie Wisły','D','4/4',92,'ABa','Pop','35687653','89876542','15641451'],
['Zegar na wieży','b','3/4',108,'ABCa','Walc','15346542','56875432','16734151'],
['Pocztówka z Lecco','Bb','6/8',84,'ABa','Barkarola','53546587','86534532','14362551'],
['W deszczu neonów','f#','4/4',82,'ABaCa','Ballada','12356543','57898654','16371451'],
['Festiwal uliczny','Eb','2/4',116,'ABCa','Polka','31355876','65435632','15162451'],
['Pod gwiazdami','Ab','3/4',92,'ABa','Nokturn','58653124','34658653','16453251'],
['Późny seans','c','4/4',90,'ABCa','Filmowa','15343256','87986543','16753451'],
['W stronę słońca','E','6/8',96,'ABa','Pop','13568765','65875431','15634151'],
['Granatowa sukienka','g','3/4',112,'ABaCa','Walc','53655432','46878564','14736151'],
['Zaułek saksofonisty','F','4/4',98,'ABCa','Jazz','35365425','68657532','14253625'],
['Na palcach','a','2/4',108,'ABa','Scherzo','13235413','57568642','17163451'],
['Światła portu','Db','6/8',86,'ABCa','Barkarola','31565865','87534654','14563451'],
['Wiosenna burza','c#','4/4',102,'ABa','Etiuda','15133568','98675432','14673551'],
['Niedzielne tango','d','2/4',96,'ABaCa','Tango','53152435','56548732','14736551'],
['Most we mgle','B','4/4',78,'ABCa','Filmowa','35568754','89865325','16451451'],
['Wśród kasztanów','G','3/4',106,'ABa','Walc','13586452','56534687','15251451'],
['Przygaszona lampa','eb','6/8',76,'ABCa','Nokturn','53432135','68567543','16374751'],
['Kawiarnia o świcie','Bb','4/4',94,'ABa','Jazz','35645324','58756432','16253451'],
['Wiatr nad jeziorem','A','6/8',104,'ABaCa','Barkarola','15356587','98654312','14651251'],
['Chód marionetek','e','2/4',120,'ABCa','Marsz','31355243','65468753','15146751'],
['Pożegnanie lata','F#','3/4',88,'ABa','Ballada','53586543','56879865','13462551'],
['Otwarty horyzont','Gb','4/4',96,'ABCa','Pop','12355876','67545321','15642551'],
['Schody do rzeki','bb','3/4',102,'ABa','Walc','51543213','35876542','17453651'],
['Złota godzina','C','4/4',84,'ABaCa','Ballada','35655432','57865831','16453451'],
['Przypływ','g#','6/8',92,'ABCa','Filmowa','13154658','89675432','16734151'],
['Parkiet z drewna','Ab','2/4',112,'ABa','Polka','53513542','68655421','11541451'],
['Nocna linia','a','4/4',88,'ABCa','Blues','35312543','56876531','11414551'],
['Biała altana','Eb','3/4',114,'ABaCa','Walc','15876543','35658564','14362551'],
['Wyścig chmur','D','2/4',124,'ABa','Etiuda','13543256','87565431','15164251'],
['List z północy','f','6/8',80,'ABCa','Miniatura','31546532','56875342','16371451'],
];

const advanced: Score[] = [
['Rapsodia nadwiślańska','c','4/4',106,'ABCa','Filmowa','15356897','86568743','16734151'],
['Tysiąc małych fal','Db','6/8',116,'ABACBa','Etiuda','13586543','58987654','16453251'],
['Walc spóźnionych gości','F#','3/4',136,'ABaCBAca','Walc','53687542','68564312','14362551'],
['Dym nad sceną','bb','4/4',104,'ABACa','Jazz','35365431','56798642','14736251'],
['Niespokojne lustro','g#','2/4',124,'ABCa','Scherzo','13152453','89786542','17163451'],
['Pociąg do Mediolanu','E','2/4',132,'ABACBa','Etiuda','15325468','98675432','15162451'],
['Nokturn na balkonie','eb','6/8',82,'ABaCa','Nokturn','58655431','46879865','16374151'],
['Poza kadrem','B','4/4',98,'ABCa','Filmowa','35658765','89867543','15634151'],
['Szkarłatny wachlarz','f','3/4',128,'ABaCBAca','Walc','31586432','56537865','14736551'],
['Podziemny klub','Bb','4/4',110,'ABACBa','Blues','35312546','67585321','11414551'],
['Bursztynowy brzeg','Gb','6/8',100,'ABCa','Barkarola','15346587','86568754','14651251'],
['W pogoni za cieniem','d#','2/4',118,'ABaCa','Tango','51532435','68765432','14736151'],
['Schody z marmuru','Ab','3/4',142,'ABACBa','Walc','13568765','56875432','16452551'],
['Przez otwarte okno','A','4/4',112,'ABCa','Pop','35876531','58679854','15641451'],
['Przed świtem','c#','6/8',88,'ABaCBAca','Nokturn','53124568','98657543','16753451'],
['Kalejdoskop','D','2/4',130,'ABACa','Scherzo','31355864','75683421','15142551'],
['Siedem latarni','g','4/4',96,'ABACBa','Jazz','35645325','68575431','16253625'],
['Taniec jaskółek','Eb','3/4',138,'ABCa','Walc','15875643','36548765','14563451'],
['Głęboki oddech','g#','4/4',86,'ABaCa','Ballada','12356587','98654321','16371451'],
['Spadające iskry','G','6/8',126,'ABACBa','Etiuda','15133586','87986543','13451651'],
['Brukowane ulice','b','2/4',114,'ABCa','Tango','53542135','68754312','17453651'],
['Księżyc nad Pragą','F','3/4',102,'ABaCBAca','Nokturn','58564321','35679865','14362551'],
['Rozstajne drogi','e','4/4',108,'ABACa','Blues','15365431','56548732','11414551'],
['Gra świateł','Db','2/4',128,'ABACBa','Polka','35315876','65468753','11561451'],
['Ruchome piaski','f#','6/8',108,'ABCa','Filmowa','13154687','98565432','14673551'],
['List bez adresu','d','3/4',116,'ABaCa','Walc','53655412','46875643','16734151'],
['Za ostatnim mostem','C','4/4',118,'ABACBa','Jazz','35685423','68576542','14253625'],
['Ogrody na dachu','B','6/8',112,'ABCa','Barkarola','31565897','86534532','16453451'],
['Mechanizm pozytywki','a','2/4',136,'ABaCBAca','Etiuda','13543215','57898654','17163451'],
['Powrót nad jezioro','Gb','4/4',94,'ABACBa','Ballada','53568764','89657532','15642551'],
];

// Circle of fifths, from six flats to six sharps.
const major = 'Gb Db Ab Eb Bb F C G D A E B F#'.split(' ');
const minor = 'eb bb f c g d a e b f# c# g# d#'.split(' ');
const letters = 'CDEFGAB';
const mod = (n: number, m: number) => ((n % m) + m) % m;
const lengths: Record<number, NoteDuration> = {
  1:'sixteenth', 2:'eighth', 3:'eighth', 4:'quarter', 6:'quarter',
  8:'half', 12:'half', 16:'whole',
};

// Rhythm cells in sixteenth notes. Negative values are rests.
const rhythms: Record<string, number[][]> = {
  '2/4': [[4,4],[4,2,2],[2,2,4],[2,4,2],[-2,2,2,2],[3,1,2,2],[1,1,2,2,2],[2,1,1,1,1,2]],
  '3/4': [[4,4,4],[8,4],[4,8],[4,2,2,4],[2,2,4,2,2],[-2,2,6,2],[3,1,2,2,4],[2,1,1,2,2,2,2]],
  '4/4': [[4,4,8],[8,4,4],[4,4,4,4],[4,2,2,6,2],[2,4,2,4,4],[-2,2,4,2,2,4],[3,1,2,2,4,2,2],[2,1,1,2,2,2,1,1,4]],
  '6/8': [[6,6],[4,2,6],[6,4,2],[2,2,2,4,2],[4,2,2,2,2],[-2,2,2,6],[3,1,2,2,2,2],[2,1,1,2,2,1,1,2]],
};

function arrange(score: Score, level: Level, index: number): MelodyDefinition {
  const [title,key,meter,bpm,form,style,theme,answer,harmony] = score;
  const isMinor = minor.includes(key);
  const signature = (isMinor ? minor : major).indexOf(key);
  if (signature < 0) throw new Error(key);
  const [numerator,denominator] = meter.split('/').map(Number);
  const ticks = numerator * 16 / denominator;
  const tonic = letters.indexOf(key[0].toUpperCase());
  const fifths = signature - 6;
  const alterations = (fifths < 0 ? 'BEADGC' : 'FCGDAE').slice(0,Math.abs(fifths));
  const top = tonic;
  const pitch = (step: number, change = 0) => {
    const letter = letters[mod(step,7)];
    const sign = (alterations.includes(letter) ? Math.sign(fifths) : 0) + change;
    return letter + ['b','','#'][sign+1] + (4 + Math.floor(step/7));
  };
  const measures: MelodyMeasureDef[] = [];
  let maxNotesPerBeat = 1;
  let usesAccidentals = false;
  const keyLabel = (isMinor ? 'es b f c g d a e h fis cis gis dis' : 'Ges Des As Es B F C G D A E H Fis').split(' ')[signature];
  const swing = style === 'Jazz' || style === 'Blues';
  const dance = ['Polka','Marsz','Tango','Walc'].includes(style);
  const running = style === 'Etiuda';
  let previous = top + 2;
  for (let section=0; section<form.length; section++) {
    const part = form[section];
    const bridge = part.toUpperCase() === 'C';
    const contrast = part === 'B';
    const line = contrast ? answer+theme : bridge ? answer.slice(4)+theme+answer.slice(0,4) : theme+answer;
    const changes = contrast ? (isMinor?'63471551':'62513451') : bridge ? '46253651' : harmony;
    for (let bar=0; bar<8; bar++) {
      const last = section === form.length-1 && bar === 7;
      const halfClose = bar === 7 && (contrast || bridge) && !last;
      const root = bar===7 ? (halfClose ? 4 : 0) : bar===6 ? 4 : Number(changes[bar])-1;
      const events = new Map<number,MelodyEventDef>();
      const rests: NonNullable<MelodyMeasureDef['rests']> = [];
      const add = (hand:'bass'|'treble', offset:number, length:number, steps:number[], change=0) => {
        const duration = lengths[Math.abs(length)];
        const offsetBeats = offset/4;
        const value = { duration, ...([3,6,12].includes(Math.abs(length)) ? {dotted:true} : {}) };
        if (length<0) {
          rests.push({clef:hand,offsetBeats,...value});
          return;
        }
        const event: MelodyEventDef = events.get(offset) || {offsetBeats};
        event[hand] = steps.map(step => ({pitch:pitch(step,change),...value}));
        events.set(offset,event);
        if (change) usesAccidentals = true;
      };
      // Alternate a chord tone with passing notes. Keep the top voice near its last attack.
      const chord = (step:number) => [0,2,4].includes(mod(step-top-root,7));
      const start = top+Number(line[2*bar])-1;
      const end = top+Number(line[2*bar+1])-1;
      const variant = (index + bar*3 + section + (part==='a'?2:0));
      const pool = level===0 ? [0,1,2,0,1,2,0] :
        level===1 ? (swing?[4,3,5,4]:[3,1,4,3,5,2,4]) :
        running ? [7,6,7,4] : swing ? [4,6,5,7] : [6,4,7,3,5,7,6];
      const rhythm = last ? [ticks] : bar===7 ? [ticks/2,ticks/2] :
        bar===3 && level===0 ? [ticks-4,-4] : rhythms[meter][pool[variant%pool.length]];
      let time=0;
      for (let i=0;i<rhythm.length;i++) {
        const len = rhythm[i];
        if (len<0) { add('treble',time,len,[]); time-=len; continue; }
        const strong = time===0 || time===(meter==='6/8'?6:8) || len>4 || i===rhythm.length-1;
        const fraction = i/Math.max(1,rhythm.length-1);
        const target = start+(end-start)*fraction + (bridge?2:0) +
          (i>0 && i<rhythm.length-1 ? (variant%2?1:-1)*(i%2?1:0) : 0);
        const floor = Math.max(0,top-3);
        const candidates = Array.from({length:top+11-floor},(_,j)=>floor+j)
          .filter(n=>!strong || chord(n));
        const cost = (n:number) => Math.abs(n-target) + Math.max(0,Math.abs(n-previous)-(level===0?2:3))*4 +
          (n===previous ? 3.2 : 0);
        let note = candidates.sort((a,b)=>cost(a)-cost(b))[0];
        if (bar===6 && i===rhythm.length-1) note = top+(previous>top+3?6:1);
        if (bar===7 && !halfClose && !last && i===0) note = top+(previous>top+3?7:0);
        if (last) note = top + (previous>top+3 ? 7 : 0);
        const double = level===2 && strong && (last || (time===0 && variant%3===0));
        const lower = [note-2,note-3].find(n=>n>=0 && chord(n));
        const steps = double && lower!==undefined ? [lower,note] : [note];
        const leading = level>0 && isMinor && root===4 && mod(note-top,7)===6 && !double && !['g#','d#'].includes(key);
        const blue = swing && !double && !strong && mod(note-top,7)===(isMinor?4:2);
        add('treble',time,len,steps,leading?1:blue?-1:0);
        previous=note;
        time+=len;
      }
      // Bass register is independent of the right-hand octave. Use open fifths
      // on minor dominants so the raised leading tone can resolve freely.
      const bass = mod(top+root+11,7)-11;
      const third = isMinor && root===4 ? bass : bass+2;
      const fifth = bass+4;
      const pair = [third,fifth];
      const single = [bass];
      const middle = third===bass ? fifth : third;
      const broken = third===bass ? [bass,fifth,bass,fifth] : [bass,third,fifth,third];
      const unit = meter==='6/8'?6:4;
      if (last) {
        add('bass',0,ticks,level===0?single:level===1?[bass,fifth]:[bass,bass+2,fifth]);
      } else if (level===0) {
        const split = meter==='4/4'?8:unit;
        if ((bar+index)%3===1 && split<ticks) {
          add('bass',0,split,single);
          add('bass',split,ticks-split,[middle]);
        } else add('bass',0,ticks,single);
      } else if (dance || (meter==='3/4' && !bridge)) {
        add('bass',0,4,single);
        for (let t=4;t<ticks;t+=4) {
          if (style==='Tango' || (level===2 && variant%3===0)) {
            add('bass',t,2,pair);
            add('bass',t+2,2,style==='Tango'?[fifth]:[third]);
          } else add('bass',t,4,pair);
        }
      } else if (swing) {
        add('bass',0,4,single);
        add('bass',4,-2,[]);
        add('bass',6,2,pair);
        add('bass',8,4,[fifth]);
        add('bass',12,4,level===2?[bass,middle]:[middle]);
      } else if (style==='Pop' && meter==='4/4') {
        add('bass',0,6,single);
        add('bass',6,2,[fifth]);
        add('bass',8,4,pair);
        add('bass',12,4,[third]);
      } else {
        const pattern = third===bass ? broken : meter==='6/8' ? [bass,third,fifth,third,fifth,third] :
          variant%2 ? broken : [bass,fifth,third,fifth];
        const stride = level===1 && meter!=='6/8' && !running ? 4 : 2;
        for (let t=0;t<ticks;t+=stride) add('bass',t,stride,[pattern[(t/stride)%pattern.length]]);
      }
      const ordered = [...events.values()].sort((a,b)=>a.offsetBeats-b.offsetBeats);
      for (const e of ordered) maxNotesPerBeat = Math.max(maxNotesPerBeat,
        (e.treble?.length || 0)+(e.bass?.length || 0));
      measures.push({events:ordered,...(rests.length?{rests}:{})});
    }
  }
  return {
    id: 'keyboard-'+level+'-'+(index+1), title,
    subtitle: [style, keyLabel+(isMinor?'-moll':'-dur'), measures.length+' taktów'].join(' · '),
    difficulty: (['Łatwa','Średnia','Zaawansowana'] as const)[level],
    keySignature: (major[signature]+' Major') as MelodyKeySignature,
    timeSignature:{numerator,denominator}, bpm, measures, maxNotesPerBeat, usesAccidentals,
  };
}

export const KEYBOARD_COLLECTION = [easy,medium,advanced].flatMap((scores,level) =>
  scores.map((score,index)=>arrange(score,level as Level,index))
);
