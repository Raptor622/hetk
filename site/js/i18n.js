// English and Estonian. The English text is the key, so a missing translation shows in English.
// Event titles are not translated here: see title() in core.js.
const read = () => { try { return JSON.parse(localStorage.getItem('hetk.lang')); } catch { return null; } };
export const LANGS = {et:'Eesti', en:'English'};
export let lang = LANGS[read()] ? read() : /^et\b/i.test(navigator.languages?.[0] || navigator.language || '') ? 'et' : 'en';
export const missing = new Set();   // for tests

// T('Show {n} more', {n: 5})
export function T(s, v){
  let out = s;
  if (lang === 'et'){ if (s in ET) out = ET[s]; else missing.add(s); }
  return v ? out.replace(/\{(\w+)\}/g, (_, k) => v[k]) : out;
}
export const events = n => lang === 'et' ? `${n} üritus${n === 1 ? '' : 't'}` : `${n} event${n === 1 ? '' : 's'}`;

// Text that sits in index.html: [data-t] elements, placeholders and labels.
const first = new Map();
export function translatePage(){
  document.documentElement.lang = lang;
  const put = (el, k, get, set) => {
    if (!first.has(el)) first.set(el, {});
    const was = first.get(el); was[k] ??= get().trim().replace(/\s+/g, ' ');
    set(T(was[k]));
  };
  document.querySelectorAll('[data-t]').forEach(el => put(el, 'html', () => el.innerHTML, s => el.innerHTML = s));
  document.querySelectorAll('[data-ta]').forEach(el => ['placeholder','aria-label'].forEach(a => el.hasAttribute(a) && put(el, a, () => el.getAttribute(a), s => el.setAttribute(a, s))));
}
const changed = [];
export const onLang = f => { f(); changed.push(f); };   // runs now and after every switch
export function setLang(l){
  lang = l; try { localStorage.setItem('hetk.lang', JSON.stringify(l)); } catch {}
  changed.forEach(f => f());
}

const ET = {
  // categories
  'Bars & drinks':'Baarid ja joogid', 'Festivals':'Festivalid', 'Concerts & gigs':'Kontserdid', 'Nightlife':'Ööelu', 'Comedy':'Komöödia', 'Markets & pop-ups':'Turud ja laadad', 'Seasonal':'Hooajaline', 'Film':'Film', 'Sport':'Sport', 'Food':'Toit', 'Exhibitions':'Näitused', 'Talks & workshops':'Loengud ja töötoad', 'Theatre & shows':'Teater ja etendused', 'Family & kids':'Pered ja lapsed', 'Other':'Muu',
  'Bars':'Baarid', 'Concerts':'Kontserdid', 'Markets':'Turud', 'Art':'Kunst', 'Workshops':'Töötoad', 'Theatre':'Teater', 'Family':'Pered', 'All':'Kõik',
  // dates
  'Today':'Täna', 'Tonight':'Täna õhtul', 'Tomorrow':'Homme', 'Now':'Praegu', 'Weekend':'Nädalalõpp', 'This weekend':'Sel nädalavahetusel',
  'From {d}':'Alates {d}', 'Until {d}':'Kuni {d}', 'Open now':'Praegu avatud', 'ongoing':'lõpp lahtine', 'Every {d}':'Igal {d}', ' until ':' kuni ',
  'Last day':'Viimane päev', 'Ends tomorrow':'Lõpeb homme', '{n} days left':'Veel {n} päeva',
  // cards
  '{v} · Location not confirmed':'{v} · Asukoht kinnitamata', 'Sold out':'Välja müüdud', 'Free':'Tasuta', 'Big one':'Suurüritus', 'Suggested':'Sinu soovitus',
  'In Estonian':'Eesti keeles', 'In Russian':'Vene keeles', 'In English':'Inglise keeles', 'Save {t}':'Salvesta {t}', 'Venue not listed':'Koht märkimata', '{c} event in Russian':'Venekeelne üritus: {c}',
  // home
  'Still up?':'Veel üleval?', 'Good morning':'Tere hommikust', 'Good afternoon':'Tere päevast', 'Good evening':'Tere õhtust', 'Search events and venues':'Otsi üritusi ja kohti',
  '1 thing on in Tallinn tonight':'Täna õhtul on Tallinnas 1 üritus', '{n} things on in Tallinn tonight':'Täna õhtul on Tallinnas {n} üritust', "What's on in Tallinn":'Mis Tallinnas toimub',
  '{n} things worth doing this weekend':'{n} asja, mida sel nädalavahetusel teha', '1 thing worth doing this weekend':'1 asi, mida sel nädalavahetusel teha', 'Hand-picked by Hetk':'Hetke käsitsi tehtud valik', '{n} hand-picked, the rest by ranking':'Käsitsi valitud: {n}, ülejäänud edetabeli järgi', "Chosen by ranking from this weekend's events":'Valitud edetabeli järgi selle nädalavahetuse üritustest', 'Hand-picked':'Käsitsi valitud',
  'See all':'Vaata kõiki', 'See all: {s}':'Vaata kõiki: {s}', 'Back in {s}':'{s}: tagasi', 'More in {s}':'{s}: edasi', 'Nothing listed here right now.':'Praegu pole siin midagi.',
  'What are you into?':'Mis sulle meeldib?', 'Pick 3 or more and they come first.':'Vali vähemalt 3 ja näitame neid esimesena.', 'Show my picks':'Näita minu valikuid', 'Skip':'Jäta vahele', 'Your interests first':'Sinu huvid eespool',
  'Near you':'Sinu lähedal', 'Next 7 days, around {a}':'Järgmised 7 päeva, piirkond: {a}', "Pick your area to see what's close by.":'Vali oma piirkond ja näed, mis on lähedal.', 'Pick my area':'Vali piirkond',
  'Ending soon':'Lõpeb varsti', 'Last chance in the next two weeks':'Viimane võimalus järgmise kahe nädala jooksul', 'Big ones to book early':'Suurüritused, mille pilet tasub varakult osta', 'Arena shows and festivals already on sale':'Suured kontserdid ja festivalid, piletid juba müügil',
  'Loading events…':'Laadin üritusi…', "<b>Couldn't load the events</b>Check your connection and reload the page.":'<b>Üritusi ei õnnestunud laadida</b>Kontrolli internetiühendust ja laadi leht uuesti.',
  // list and search
  'Any date':'Kõik kuupäevad', 'Long-running':'Kestab kauem', 'Big ones':'Suurüritused', 'Filters':'Filtrid', 'Filters ({n})':'Filtrid ({n})',
  'Open that day':'Sel päeval avatud', 'Exhibitions, markets and seasonal things':'Näitused, turud ja hooajalised üritused', 'Open all weekend':'Avatud kogu nädalavahetuse', 'In the next three weeks':'Järgmise kolme nädala jooksul',
  'Around {a}':'Piirkond: {a}', 'Next 7 days':'Järgmised 7 päeva', 'Opening later':'Avatakse hiljem', 'Runs for a while':'Kestab kauem', '{e} in {c}':'{e}: {c}', 'Show {n} more':'Näita veel {n}',
  'Nothing matches':'Midagi ei leitud', 'No events for "{q}".':'Otsingule „{q}“ ei vasta ükski üritus.', 'No events for "{q}" on these dates.':'Otsingule „{q}“ ei vasta neil kuupäevadel ükski üritus.', 'Try another date or fewer filters.':'Proovi teist kuupäeva või vähem filtreid.', 'Search all dates':'Otsi kõigilt kuupäevadelt', 'Clear search and filters':'Tühjenda otsing ja filtrid',
  // saved and profile
  'Nothing saved yet':'Midagi pole veel salvestatud', 'Tap the heart on any event to keep it here.':'Puuduta ürituse juures südant ja leiad selle siit.', 'Find something':'Leia midagi', 'Already over':'Juba läbi',
  'Old Town':'Vanalinn', 'City centre':'Kesklinn', 'Port':'Sadam', 'your spot on the map':'sinu koht kaardil',
  // map
  'on now':'praegu', 'tonight':'täna õhtul', 'tomorrow':'homme', 'this weekend':'sel nädalavahetusel', 'Show all events':'Näita kõiki üritusi', '{n} not on the map, listed below':'{n} pole kaardil, vaata allpool', 'See all {n}':'Vaata kõiki ({n})',
  'Not on the map':'Pole kaardil', "The exact location isn't confirmed. Check the source.":'Täpne asukoht on kinnitamata. Vaata allikast.', "The map couldn't load. The list still works.":'Kaarti ei õnnestunud laadida. Nimekiri töötab edasi.',
  '{e} at {v}':'{e}: {v}', '{e} close together':'{e} lähestikku', 'Close together here':'Siin lähestikku', 'Your area':'Sinu piirkond', 'Zoom in':'Suurenda', 'Zoom out':'Vähenda', 'Set my area':'Määra minu piirkond',
  // event page
  'Back':'Tagasi', 'Original title: {t}':'Algne pealkiri: {t}', 'The original title is in Russian.':'Algne pealkiri on vene keeles.', 'Saved':'Salvestatud', 'Save':'Salvesta', 'Directions':'Juhised', 'Look up':'Otsi kaardilt', 'Map':'Kaart', 'Share':'Jaga', 'Copy this link':'Kopeeri see link', 'Open in Hetk':'Ava Hetkes',
  'This event is over':'See üritus on läbi', 'No longer listed':'Pole enam nimekirjas', 'This event is over or no longer listed':'See üritus on läbi või pole enam nimekirjas', 'Events leave Hetk once they have happened. Here is what comes next.':'Möödunud üritused kaovad Hetkest. Vaata, mis on tulemas.', 'It may have been cancelled or moved. Check the source.':'Üritus võib olla ära jäetud või edasi lükatud. Vaata allikast.', "See what's on":'Vaata, mis toimub',
  'Time not listed':'Kellaaeg märkimata', 'About {d} from {a}':'Umbes {d} kaugusel ({a})', 'Location not confirmed. Check the source before you go.':'Asukoht on kinnitamata. Vaata enne minekut allikast.',
  'Price not listed':'Hind märkimata', 'Listed as sold out':'Allika järgi välja müüdud', 'Estonian listing':'Kirjeldus eesti keeles', 'Russian listing':'Kirjeldus vene keeles', 'English listing':'Kirjeldus inglise keeles', 'Language not stated':'Keel märkimata',
  'The event itself is probably in Estonian':'Üritus ise on tõenäoliselt eesti keeles', 'The event itself is probably in Russian':'Üritus ise on tõenäoliselt vene keeles', 'The event itself is probably in English':'Üritus ise on tõenäoliselt inglise keeles',
  'Other dates':'Teised kuupäevad', 'About':'Kirjeldus', 'The description is in Russian. You can read it at the source.':'Kirjeldus on vene keeles. Seda saab lugeda allikast.',
  "Weekly night, last confirmed on the venue's own site on {d}.":'Iganädalane üritus, viimati kinnitatud koha enda lehel {d}.', 'Weekly night, last confirmed on Instagram on {d}.':'Iganädalane üritus, viimati kinnitatud Instagramis {d}.',
  "Found in the city's public-event permits. Times and details are on the permit page.":'Leitud linna avalike ürituste lubade seast. Ajad ja üksikasjad on loa lehel.', 'Source':'Allikas', 'Sources':'Allikad', 'Website':'Veebileht', 'Tickets':'Piletid', 'Remove my suggestion':'Kustuta minu soovitus',
  'Get tickets on {s}':'Osta pilet: {s}', 'Open on {s}':'Ava: {s}', 'the website':'veebileht', 'the source':'allikas',
  'Curated':'Käsitsi kontrollitud', 'Venue website':'Koha veebileht', 'Visit Estonia (national tourism data)':'Visit Estonia (riiklikud turismiandmed)', 'Tallinn permits (AKIS)':'Tallinna load (AKIS)', 'Your suggestion':'Sinu soovitus',
  // messages
  'Removed from saved':'Salvestatute hulgast eemaldatud', 'Link copied':'Link kopeeritud', 'Suggestion removed':'Soovitus kustutatud', 'Move the map to your spot, then tap the target button':'Liiguta kaart oma kohale ja puuduta sihiku nuppu',
  'Write the name':'Kirjuta nimi', 'Write the name in Latin letters':'Kirjuta nimi ladina tähtedega', 'Write the place':'Kirjuta koht', 'This date is already over':'See kuupäev on juba möödas',
  'Use the middle of the map':'Kasuta kaardi keskpunkti', 'Choose on the map':'Vali kaardilt', 'Forget my area':'Unusta minu piirkond', 'The end date is before the start':'Lõppkuupäev on enne algust', 'Added to your suggestions':'Lisatud sinu soovituste hulka',
  // organisers
  'Organising something?':'Korraldad midagi?', "Add your event to Hetk. It's free.":'Lisa oma üritus Hetke. See on tasuta.', 'Add your event':'Lisa oma üritus', "For organisers. It's free, and it appears in Hetk once we have checked it.":'Korraldajatele. Lisamine on tasuta ja üritus ilmub Hetke pärast seda, kui oleme selle üle vaadanud.',
  'Name of the event':'Ürituse nimi', 'Name in English (optional)':'Nimi inglise keeles (valikuline)', 'Venue':'Toimumiskoht', 'Address in Tallinn':'Aadress Tallinnas', 'Price (optional)':'Hind (valikuline)', 'From 10 €':'Alates 10 €', 'Link to tickets or more information (optional)':'Link piletitele või lisainfole (valikuline)', 'What happens there? (optional)':'Mis seal toimub? (valikuline)', 'Your name or organisation':'Sinu nimi või organisatsioon', 'Your email':'Sinu e-post',
  'I organise this event, or the organiser has asked me to add it':'Korraldan seda üritust või lisan selle korraldaja palvel', 'Your name and email are not shown in Hetk. We use them only for questions about this event, and remove them from our list 90 days after it.':'Sinu nime ja e-posti Hetkes ei näidata. Kasutame neid ainult selle ürituse kohta küsimiseks ja kustutame need oma nimekirjast 90 päeva pärast üritust.',
  'Send':'Saada', 'Sending…':'Saadan…', 'Thank you, we have it':'Aitäh, üritus on käes', "We check every event before it appears. If something is unclear, we'll write to you.":'Vaatame iga ürituse enne avaldamist üle. Kui midagi jääb selgusetuks, kirjutame sulle.', 'Add another':'Lisa veel üks', 'Done':'Valmis',
  'Write the address':'Kirjuta aadress', 'Write your name':'Kirjuta oma nimi', 'The link must start with https://':'Link peab algama https://', 'Check this field and send again':'Kontrolli seda välja ja saada uuesti', "It didn't go through. Nothing you wrote is lost. Try again in a moment.":'Saatmine ei õnnestunud. Kirjutatu on alles. Proovi hetke pärast uuesti.', 'Added by the organiser.':'Lisanud korraldaja.', 'Organiser':'Korraldaja', 'Organisers':'Korraldajad',
  // page text
  'Home':'Avaleht', 'Profile':'Profiil', 'Main':'Peamenüü', 'Saved events':'Salvestatud üritused', 'Categories':'Kategooriad', 'Search on the map':'Otsi kaardilt', 'When':'Millal', 'Events on the map':'Üritused kaardil', 'Show or hide the list':'Näita või peida nimekiri', 'Events, venues, artists':'Üritused, kohad, esinejad', 'Search events':'Otsi üritusi',
  'Language':'Keel', 'Your interests':'Sinu huvid', 'These decide what comes first on Home.':'Nende järgi valime, mis on avalehel eespool.', 'Used for "Near you". It stays in this browser.':'Selle järgi näitame, mis on sinu lähedal. Salvestatakse ainult siin brauseris.',
  'Know something we missed?':'Kas midagi jäi puudu?', 'A gig, a pop-up, a weekly quiz, a seasonal market.':'Kontsert, pop-up, iganädalane mälumäng või hooajaline turg.', 'Suggest an event':'Soovita üritust', 'Where the data comes from':'Kust andmed pärinevad',
  "Every event links to its source. Check there before you go. Titles in Estonian or Russian are shown in English, and an Estonian original title is on the event's page.":'Iga ürituse juures on link allikale. Vaata sealt enne minekut üle. Venekeelsed pealkirjad näitame inglise keeles.',
  'Piletimaailm data is used under CC BY-SA 3.0.':'Piletimaailma andmeid kasutame litsentsi CC BY-SA 3.0 alusel.', "Tallinn permit data comes from the city's open data (AKIS).":'Tallinna lubade andmed pärinevad linna avaandmetest (AKIS).',
  'National tourism event data':'Riiklikud turismiürituste andmed', 'is used under CC BY 4.0.':'on kasutusel litsentsi CC BY 4.0 alusel.', 'Map:':'Kaart:', 'through':'kaudu', 'Address points: Estonian address data, through Overture Maps.':'Aadressipunktid: Eesti aadressiandmed, allikas Overture Maps.', 'Event pictures come from Fienta and Piletilevi and belong to the organisers.':'Ürituste pildid pärinevad Fientast ja Piletilevist ning kuuluvad korraldajatele.', 'Map drawing by MapLibre. Icons by Lucide.':'Kaardi joonistab MapLibre. Ikoonid: Lucide.',
  'Hetk is a prototype. Saved events, interests and suggestions are kept only in this browser.':'Hetk on prototüüp. Salvestatud üritused, huvid ja soovitused on alles ainult siin brauseris.',
  'Close':'Sulge', 'Free only':'Ainult tasuta', 'Hide sold out':'Peida välja müüdud', 'Clear':'Tühjenda', 'Show events':'Näita üritusi', 'Where are you?':'Kus sa oled?', 'Pick the area closest to you.':'Vali endale lähim piirkond.',
  'What is it?':'Mis üritus see on?', 'Vinyl flea market':'Vinüülikirbukas', 'Where?':'Kus?', 'Venue name or address':'Koha nimi või aadress', 'How often?':'Kui tihti?', 'One date':'Ühel kuupäeval', 'Runs for a period':'Kestab mitu päeva', 'Every week':'Iga nädal', 'Date or start':'Kuupäev või algus', 'Until (optional)':'Kuni (valikuline)', 'Time':'Kellaaeg', 'Category':'Kategooria', 'Link (optional)':'Link (valikuline)', "It's free":'Tasuta', 'For now this is saved only in your browser and marked "Suggested". Nobody else sees it.':'Praegu salvestub see ainult sinu brauserisse märkega „Sinu soovitus“. Keegi teine seda ei näe.', 'Cancel':'Loobu', 'Add event':'Lisa üritus',
  '{n} events, {p} of them on the map. Collected {d} from {s}.':'{n} üritust, neist {p} kaardil. Kogutud {d}. Allikad: {s}.', ' (last good copy)':' (viimane toimiv koopia)', 'Tallinn permits':'Tallinna load', 'Visit Estonia data':'Visit Estonia andmed', 'Hand-checked':'Käsitsi kontrollitud', 'Weekly venue nights':'Iganädalased üritused'
};
