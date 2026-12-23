This scene makes a diagram move on its own photo. Check the result with fresh eyes, as a strict science teacher would.

Image 1: the original photo with a grid.
Image 2: the photo with each part's outline drawn in colour and labelled with its id. Drag handles are arrows.
Image 3: moments from the running scene, left to right, top to bottom: (1) as it opens; (2) default settings after 0.7 s; (3) speed=0 after 1.5 s; (4) speed=120 after 1.5 s; (5) running=0 after 1.5 s.

Look for: outlines that miss, cut through or include too much; leftover bits of an erased line, or erased things that should have stayed; ropes, rods or rays whose ends do not touch what they join; parts that land in the wrong place or overlap wrongly; flows off their wire or vessel, or running the wrong way; anything that is scientifically wrong. Ignore small cosmetic differences.

# Scene now
{"title":"A pair of gears","subject":"Physics","summary":"The small driver gear pushes the big gear round, tooth by tooth, in the opposite direction. The big gear has twice as many teeth (24 against 12), so it turns half as fast but with twice the turning force. Shown at real speed, ignoring friction.","confidence":"high","unreadable":[],"height":679,"controls":[{"id":"speed","label":"Driver speed","kind":"slider","min":0,"max":120,"step":5,"default":60,"unit":"turns/min"},{"id":"running","label":"Driver","kind":"toggle","min":0,"max":1,"step":1,"default":1,"on":"Turning","off":"Stopped"}],"state":[{"id":"driverTurns","init":"0","rate":"running*speed/60"}],"values":[{"id":"driverRpm","expr":"running*speed","label":"Driver speed","unit":"turns/min","digits":0},{"id":"bigRpm","expr":"driverRpm*12/24","label":"Big gear speed","unit":"turns/min","digits":1},{"id":"forceGain","expr":"24/12","label":"Turning force multiplied by","unit":"times","digits":0},{"id":"bigTurns","expr":"-driverTurns*12/24","digits":1},{"id":"teethDriver","expr":"driverRpm*12/60","label":"Teeth meeting each second","digits":0},{"id":"teethBig","expr":"bigRpm*24/60","digits":1}],"parts":[{"id":"big","name":"Big gear (24 teeth)","explain":"The driven gear. Each tooth of the driver moves it on by one tooth, so the driver must go round twice to turn this gear once. It turns the opposite way, at half the speed, with twice the turning force.","outline":[[807.5,348.7],[804.3,372.1],[776,381.3],[795.5,403.8],[786.3,425.6],[756.6,427.1],[769.7,453.9],[755.1,472.5],[726,466.4],[731.7,495.6],[712.9,509.8],[686.4,496.3],[684.2,526],[662.4,534.8],[640.3,515],[630.6,543.2],[607.2,546],[590.9,521.1],[574.3,545.7],[550.9,542.5],[541.7,514.2],[519.2,533.7],[497.4,524.5],[495.9,494.8],[469.1,507.9],[450.5,493.3],[456.6,464.2],[427.4,469.9],[413.2,451.1],[426.7,424.6],[397,422.4],[388.2,400.6],[408,378.5],[381,367.8],[377.5,345.8],[403.9,336.8],[403.9,320.6],[377.5,312.5],[381.2,290],[408.8,279.9],[389.3,257.4],[398.5,235.6],[428.2,234.1],[415.1,207.3],[429.7,188.7],[458.8,194.8],[453.1,165.6],[471.9,151.4],[498.4,164.9],[500.6,135.2],[522.4,126.4],[544.5,146.2],[554.2,118],[577.6,115.2],[593.9,140.1],[610.5,115.5],[633.9,118.7],[643.1,147],[665.6,127.5],[687.4,136.7],[688.9,166.4],[715.7,153.3],[734.3,167.9],[728.2,197],[757.4,191.3],[771.6,210.1],[758.1,236.6],[787.8,238.8],[796.6,260.6],[776.8,282.7],[805,292.4],[807.8,315.8],[782.9,332.1]],"solid":true,"move":{"rotate":"mod(bigTurns,1)*360","pivot":[592.2,330.7]}},{"id":"driver","name":"Driver gear (12 teeth)","explain":"This is the gear that is turned from outside. It goes clockwise, and its teeth push the teeth of the big gear. Tap it to stop or start it.","outline":[[376.6,314],[404.1,317.8],[404.1,339.4],[376.6,343.8],[372.1,359],[393.7,375.6],[383.4,397.7],[358.1,387.2],[348,397.1],[358.1,422.6],[336.1,435],[319.4,413.3],[305.8,416.8],[301.8,443.9],[276.6,443.7],[273,416.6],[259.3,412.8],[242.4,434.3],[220.6,421.5],[231.1,396.2],[221.2,386.1],[195.7,396.2],[183.3,374.2],[205,357.5],[201.5,343.9],[174.4,339.9],[174.6,314.7],[201.7,311.1],[205.5,297.4],[184,280.5],[196.8,258.7],[222.1,269.2],[232.2,259.3],[222.1,233.8],[244.1,221.4],[260.8,243.1],[274.4,239.6],[278.4,212.5],[303.6,212.7],[307.2,239.8],[320.9,243.6],[337.8,222.1],[359.6,234.9],[349.1,260.2],[359,270.3],[384.5,260.2],[394.7,282.3],[372.7,298.2]],"solid":true,"move":{"rotate":"mod(driverTurns,1)*360","pivot":[290,328.2]},"tap":"running"},{"id":"arrow","name":"Direction arrow","explain":"The arrow shows that the driver turns clockwise. Two gears that touch always turn opposite ways, so the big gear goes anticlockwise.","outline":[[183,213],[221,176],[278,165],[322,164],[342,179],[319,188],[282,175],[228,186],[190,217]]}],"draw":[{"id":"driverTag","type":"text","x":90,"y":330,"text":"{driverRpm} rpm","size":24,"color":"#a86a00"},{"id":"bigTag","type":"text","x":895,"y":330,"text":"{bigRpm} rpm","size":24,"color":"#2f6473"}],"erase":[],"whatIf":[{"question":"What if the driver turns twice as fast?","set":{"speed":120,"running":1},"answer":"The big gear also turns twice as fast, 60 turns a minute. It is still half the driver's speed, because the ratio depends only on the teeth: 12 to 24."},{"question":"What if the driver turns slowly?","set":{"speed":10,"running":1},"answer":"The big gear makes only 5 turns a minute. Watch the black dots: the driver's dot goes round twice while the big gear's dot goes round once."},{"question":"What if the driver stops?","set":{"running":0},"answer":"The big gear stops at once too. Their teeth are locked together, so one cannot turn without the other."}],"checks":[{"claim":"At the printed 60 turns a minute, the 24-tooth gear makes 30","set":{"speed":60,"running":1},"after":0,"expect":"abs(bigRpm - 30) < 0.001"},{"claim":"After 2 seconds the driver has made 2 turns and the big gear 1 turn the other way","set":{"speed":60,"running":1},"after":2,"expect":"abs(driverTurns - 2) < 0.1 && abs(bigTurns + 1) < 0.05"},{"claim":"The same number of teeth pass the meeting point on both gears","set":{"speed":95,"running":1},"after":0,"expect":"abs(teethDriver - teethBig) < 0.001 && teethDriver > 0"},{"claim":"What is lost in speed is gained in turning force","set":{"speed":120,"running":1},"after":0,"expect":"abs(bigRpm*forceGain - driverRpm) < 0.001 && bigRpm == 60"},{"claim":"With the driver at zero speed, nothing turns","set":{"speed":0,"running":1},"after":3,"expect":"bigRpm == 0 && abs(bigTurns) < 0.001"}]}

# Units
The photo is 1000 units wide and 679 units tall. x grows to the right, y grows DOWN. The second image is the same photo with a grid every 100 units; read positions from it.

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