This scene makes a diagram move on its own photo. Check the result with fresh eyes, as a strict science teacher would.

Image 1: the original photo with a grid.
Image 2: the photo with each part's outline drawn in colour and labelled with its id. Drag handles are arrows.
Image 3: moments from the running scene, left to right, top to bottom: (1) as it opens; (2) default settings after 0.7 s; (3) closed=1 after 1.5 s; (4) volts=1.5 after 1.5 s; (5) volts=12 after 1.5 s; (6) res=0 after 1.5 s.

Look for: outlines that miss, cut through or include too much; leftover bits of an erased line, or erased things that should have stayed; ropes, rods or rays whose ends do not touch what they join; parts that land in the wrong place or overlap wrongly; flows off their wire or vessel, or running the wrong way; anything that is scientifically wrong. Ignore small cosmetic differences.

# Scene now
{"title":"A simple series circuit","subject":"Physics","summary":"Tap the switch: when it closes there is one complete loop, so the battery drives the same current through the bulb and the resistor, and the bulb lights. The dots show the direction of conventional current, from + round to -, and move faster when the current is bigger; they are a picture of the current, not the real speed of the electrons. The bulb is treated as a fixed 20 Ω.","confidence":"high","unreadable":[],"height":719,"controls":[{"id":"closed","label":"Switch","kind":"toggle","min":0,"max":1,"step":1,"default":0,"on":"Closed","off":"Open"},{"id":"volts","label":"Battery","kind":"slider","min":1.5,"max":12,"step":1.5,"default":9,"unit":"V"},{"id":"res","label":"Resistor","kind":"slider","min":0,"max":50,"step":5,"default":10,"unit":"Ω"}],"state":[{"id":"lever","init":"0","rate":"9*(closed-lever)"}],"values":[{"id":"joined","expr":"closed && lever > 0.98 ? 1 : 0","digits":1},{"id":"total","expr":"res+20","label":"Total resistance","unit":"Ω","digits":0},{"id":"current","expr":"joined*volts/total","label":"Current","unit":"A","digits":2},{"id":"vbulb","expr":"current*20","label":"Voltage across bulb","unit":"V","digits":1},{"id":"vres","expr":"current*res","label":"Voltage across resistor","unit":"V","digits":1},{"id":"power","expr":"current*current*20","label":"Bulb power","unit":"W","digits":1},{"id":"bright","expr":"power > 0 ? clamp((power/7.2)^0.4,0,1) : 0","digits":1}],"parts":[{"id":"battery","name":"Battery","explain":"Pushes current round the loop. The long thin line is its + side and the short thick line is its - side.","outline":[[154,345],[196,345],[245,328],[270,328],[270,352],[246,360],[230,404],[172,404],[172,388],[154,362]]},{"id":"switch","name":"Switch","explain":"Tap it to open or close the circuit. With the arm up there is a gap, and no current can flow anywhere in the loop.","outline":[[431,174],[438,167],[484,138],[538,105],[546,107],[544,115],[489,151],[441,182],[434,184]],"move":{"rotate":"30.6*lever","pivot":[427.5,182]},"tap":"closed"},{"id":"contact","name":"Switch contact","explain":"The switch arm lands here to complete the loop. Tap it to open or close the switch.","outline":[[545,166],[569,166],[569,190],[545,190]],"tap":"closed"},{"id":"bulb","name":"Bulb (20 Ω)","explain":"Turns electrical energy into light and heat. It gets brighter when more current flows through it.","outline":[[800,294],[823,299],[840,313],[849,335],[848,358],[838,377],[822,390],[802,394],[780,390],[763,378],[752,360],[750,340],[756,320],[771,304]]},{"id":"resistor","name":"Resistor","explain":"Makes it harder for current to flow. It is in series with the bulb, so it lowers the current in the whole loop and takes a share of the battery's voltage.","outline":[[409,558],[426,531],[432,531],[457,576],[484,530],[491,530],[518,574],[545,529],[552,529],[578,573],[588,554],[597,556],[581,590],[575,590],[549,545],[521,591],[515,591],[487,546],[460,593],[453,593],[428,547],[416,567]]}],"draw":[{"id":"glow","type":"glow","x":800,"y":344,"radius":"70+80*bright","color":"#ffc400","strength":"bright"},{"id":"hinge","type":"dot","x":427.5,"y":182,"radius":8,"color":"#1b2857"},{"id":"flow","show":"joined","type":"flow","path":[[201,397],[200.5,352],[199,270],[198,185],[255,183.5],[310,182],[370,183],[427,181.5],[557,178],[580,179.5],[600,178],[750,177],[797,175.5],[798.5,230],[800,300],[801,345],[801.5,390],[802.5,450],[801,490],[803,555],[760,555],[705,558.5],[650,557],[592,558.5],[578,583.5],[548.5,535],[518,584.5],[487,536],[457,586.5],[428,537],[413.5,562],[370,561.5],[325,561],[288,564.5],[245,563],[203,563],[201,520],[203,465]],"color":"#e0451a","speed":"min(266*current,160)","size":6,"spacing":34,"curve":false,"closed":true},{"id":"tag","type":"text","x":500,"y":375,"text":"{current} A","size":32,"color":"#1238e0"}],"erase":[],"whatIf":[{"question":"What if the switch is closed?","set":{"closed":1,"volts":9,"res":10},"answer":"The loop is complete. The total resistance is 10 + 20 = 30 Ω, so the current is 9 ÷ 30 = 0.3 A, and it is the same everywhere in the loop."},{"question":"What if the resistor is 40 Ω instead of 10 Ω?","set":{"closed":1,"volts":9,"res":40},"answer":"The total becomes 60 Ω, twice as much, so the current halves to 0.15 A. The bulb gets only a quarter of the power and is much dimmer."},{"question":"What if the resistor is replaced by plain wire?","set":{"closed":1,"volts":9,"res":0},"answer":"Now only the bulb limits the current: 9 ÷ 20 = 0.45 A. The bulb gets the full 9 V and shines brighter."}],"checks":[{"claim":"With the switch open no current flows and the bulb is dark","set":{"closed":0,"volts":12},"after":1,"expect":"current == 0 && bright == 0"},{"claim":"With the printed values the current is 0.3 A","set":{"closed":1},"after":2,"expect":"abs(current-0.3) < 0.001"},{"claim":"The bulb and resistor share the battery's 9 V as 6 V and 3 V","set":{"closed":1},"after":2,"expect":"abs(vbulb-6) < 0.01 && abs(vres-3) < 0.01"},{"claim":"Doubling the total resistance halves the current","set":{"closed":1,"res":40},"after":2,"expect":"abs(current-0.15) < 0.001"},{"claim":"With no resistor the bulb gets the whole battery voltage","set":{"closed":1,"res":0,"volts":12},"after":2,"expect":"abs(vbulb-12) < 0.01 && abs(current-0.6) < 0.001"}]}

# Units
The photo is 1000 units wide and 719 units tall. x grows to the right, y grows DOWN. The second image is the same photo with a grid every 100 units; read positions from it.

# What you write
One JSON object, nothing else:
{
 "title": "short plain title",
 "subject": "Physics | Biology | ...",
 "summary": "1-2 plain sentences: how this thing works",
 "confidence": "high" | "medium" | "low",
 "unreadable": ["anything on the page you could not read or are unsure about"],
 "controls": [{"id":"load","label":"Load","kind":"slider","min":0,"max":100,"step":5,"default":40,"unit":"N"},
              {"id":"closed","label":"Switch","kind":"toggle","default":1,"on":"Closed","off":"Open"}],
 "state": [{"id":"angle","init":"0.3","rate":"speed"}],
 "values": [{"id":"effort","expr":"load/2","label":"Effort needed","unit":"N","digits":0}],
 "parts": [{"id":"bob","name":"Bob","explain":"One or two sentences on what this part does.","outline":[[x,y],...],
            "move":{"dx":F,"dy":F,"rotate":F,"scaleX":F,"scaleY":F,"opacity":F,"pivot":[x,y]},
            "tint":{"color":"#e03020","amount":F}, "solid":false,
            "drag":{"control":"load","from":[x,y],"to":[x,y]}, "tap":"closed"}],
 "erase": [{"id":"oldrope","outline":[[x,y],...]}],
 "draw": [{"id":"rope","type":"line","points":[[F,F],[F,F]],"color":"#222222","width":4,"dash":false,"curve":false,"arrow":false,"alpha":F,"show":F,"under":false},
          {"id":"current","type":"flow","path":[[x,y],...],"color":"#1238e0","speed":F,"size":6,"spacing":34,"curve":false,"closed":true,"show":F},
          {"id":"light","type":"glow","x":F,"y":F,"radius":F,"color":"#ffc400","strength":F},
          {"id":"spot","type":"dot","x":F,"y":F,"radius":F,"color":"#222222"},
          {"id":"tag","type":"text","x":F,"y":F,"text":"{effort} N","size":26,"color":"#1238e0"}],
 "whatIf": [{"question":"What if ...?","set":{"load":80},"answer":"What happens, and why, in 1-3 sentences."}],
 "checks": [{"claim":"Double the load needs double the effort","set":{"load":80},"after":0,"expect":"effort == 40"}]
}
F is a formula in a string, or a number. Leave out any field you do not need. outline, path, pivot, from and to take plain numbers only.

# Formulas
Operators + - * / % ^, comparisons, && || !, and a ? b : c. True is 1, false is 0. Functions: sin, cos, tan, asin, acos, atan, atan2, sqrt, abs, exp, log, sign, floor, ceil, round, hypot, min, max, mod, clamp, lerp, smoothstep, pulse. Constants pi and tau. Trigonometry is in radians; "rotate" is in degrees, clockwise on screen. pulse(phase, from, to) rises from 0 to 1 and back while phase (repeats every 1) is between from and to.
"t" is seconds since the start. "values" are worked out in order, so each may use controls, state and the values above it. "state" is for things with memory or momentum: "rate" is its change per second. If a control changes the speed of a cycle, keep the phase as state (rate = speed); "t*speed" would jump when the control moves.

# How the picture works
- A part with "move" is cut out of the photo along its outline as ink (paper becomes see-through) and the gap is filled with paper. Everything inside the outline moves with it, so go around the part closely, about 4 units outside its ink, and keep out lines and labels that belong to something else.
- dx, dy, rotate are measured from how the photo shows it, so they must be 0 (and scale 1) in the state the photo shows. Choose defaults that match the photo.
- Lines that connect a moving part to something fixed (ropes, rods, springs, light rays, wires) must stretch: "erase" the printed line and "draw" it again with formulas for its ends. Match its colour and thickness. Erase only that line, closely.
- "solid": true keeps the paper too. Use it for a filled part that must hide what is behind it.
- "flow" is a stream of dots: current, blood, water, air. "speed" is units per second along the path, about 40-160; negative runs backwards; 0 shows nothing. "closed" joins the end to the start.
- "tint" washes a colour over a part (0 to 1). "glow" is for light and heat.
- Text on the photo is already there. Add "text" only for one or two live numbers, on empty paper.
- "drag" lets a finger move a part: from is where the part's handle is at the control's min, to is where it is at max. "tap" flips a toggle.
- Limits: controls 5, state 12, values 40, parts 24, draw 40, erase 12, whatIf 5, checks 12, points 80.

# Your reply
If everything important is right, reply with only {"ok": true}. Otherwise fix it.
Reply with only a JSON object holding what changes:
{"set": {"parts":[{"id":"bob","outline":[...]}], "draw":[...], "values":[...], "checks":[...]}, "remove": {"draw":["id"]}}
Items in controls, state, values, parts, draw and erase are matched by id: the fields you give replace that item's fields, and a new id adds an item. "values" keep their order; new ones go last. "whatIf" and "checks" are replaced as whole lists. Title, summary, confidence and unreadable can be set too.