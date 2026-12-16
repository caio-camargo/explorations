// The first six digits identify installed hardware. The last is the paint scheme.
Object.assign(reference,{
  slots:['Cockpit','Fuselage','Wings','Tail','Landing gear','Nacelles'],
  variants:[
    ['Venture • Crew','Zarya • Dome','Caravel • Bridge','Tern • Survey','Chough • Utility','Umbra • Tandem'],
    ['Split cargo bay','Passenger cabin','Freight hold','Survey lab','Short utility','Solar relay'],
    ['Cranked delta','Polar taper','High transport','Inverted gull','Short field','Solar span'],
    ['Shuttle fin','High T-tail','Twin rudders','Swept fork','Low stabilizer','Butterfly'],
    ['Shuttle twin','Polar wheels','Freight bogie','Light twin','Bush tyres','Slim single'],
    ['Fan ducts','Polar props','Heavy fans','Survey props','Radial props','Electric pair','Clean wing']
  ],
  presets:['Venture','Snow Goose','Caravel','Tern','Chough','Sunbeam'],
  codes:['1111171','2222222','3333333','4444444','5555555','6666666'],
  decode(text){
    if(!/^[1-6]{5}[1-7][1-6]$/.test(text))return null;
    const bits=Array.from(text,c=>+c-1);
    return {parts:bits.slice(0,6),school:bits[6]};
  },
  encode({parts,school}){return [...parts,school].map(i=>i+1).join('')}
});
