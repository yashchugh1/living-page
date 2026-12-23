This scene makes a diagram move on its own photo. Check the result with fresh eyes, as a strict science teacher would.

Image 1: the original photo with a grid.
Image 2: the photo with each part's outline drawn in colour and labelled with its id. Drag handles are arrows.
Image 3: moments from the running scene, left to right, top to bottom: (1) as it opens; (2) default settings after 0.7 s; (3) rpm=0 after 1.3 s; (4) rpm=90 after 1.3 s; (5) reverse=1 after 1.3 s.

Look for: outlines that miss, cut through or include too much; leftover bits of an erased line, printed labels left behind by a part that moved away, printed numbers that are no longer true, or erased things that should have stayed; ropes, rods or rays whose ends do not touch what they join; parts that land in the wrong place or overlap wrongly; flows off their wire or vessel, or running the wrong way; anything that is scientifically wrong. Ignore small cosmetic differences.

# Scene now
{"title":"A pair of gears","subject":"Physics","summary":"The teeth lock together, so every tooth of the small driver pushes along one tooth of the big gear. The big gear has twice as many teeth (24 against 12), so it turns the other way at half the speed, with twice the turning force.","confidence":"high","unreadable":[],"height":679,"controls":[{"id":"rpm","label":"Driver speed","kind":"slider","min":0,"max":90,"step":2,"default":60,"unit":"turns/min"},{"id":"reverse","label":"Driver direction","kind":"toggle","min":0,"max":1,"step":1,"default":0,"on":"Anticlockwise","off":"Clockwise"}],"state":[{"id":"turns","init":"0","rate":"(reverse ? -1 : 1)*rpm/60"}],"values":[{"id":"driven","expr":"rpm*12/24","label":"Big gear speed","unit":"turns/min","digits":0},{"id":"force","expr":"24/12","label":"Turning force multiplied by","unit":"times","digits":0},{"id":"smallAngle","expr":"360*turns","digits":1},{"id":"bigAngle","expr":"-360*turns*12/24","digits":1}],"parts":[{"id":"big","name":"Big gear (24 teeth)","explain":"It is pushed round by the driver, one tooth at a time. With 24 teeth it needs two full turns of the driver to go round once, and it always turns the opposite way. Watch its black spot to count its turns.","outline":[[809.5,330.7],[806.2,368.5],[796.4,405.1],[780.4,439.5],[758.6,470.5],[731.8,497.3],[700.8,519.1],[666.4,535.1],[629.8,544.9],[592,548.2],[554.2,544.9],[517.6,535.1],[483.2,519.1],[452.2,497.3],[425.4,470.5],[403.6,439.5],[387.6,405.1],[377.8,368.5],[374.5,330.7],[377.8,292.9],[387.6,256.3],[403.6,221.9],[425.4,190.9],[452.2,164.1],[483.2,142.3],[517.6,126.3],[554.2,116.5],[592,113.2],[629.8,116.5],[666.4,126.3],[700.8,142.3],[731.8,164.1],[758.6,190.9],[780.4,221.9],[796.4,256.3],[806.2,292.9]],"move":{"rotate":"bigAngle","pivot":[592,330.7]}},{"id":"driver","name":"Driver gear (12 teeth)","explain":"This is the gear that is turned from outside, for example by a motor. Its 12 teeth push the teeth of the big gear. Tap it to turn it the other way.","outline":[[275.9,239.7],[279.3,212.7],[303.5,213],[306.3,240.1],[322,244.5],[338.5,222.8],[359.3,235.2],[348.2,260.1],[359.6,271.7],[384.7,261.2],[396.5,282.3],[374.4,298.3],[378.5,314.1],[404,317.5],[404,341.7],[378.1,344.5],[373.7,360.2],[395.4,376.7],[383,397.5],[358.1,386.4],[346.5,397.8],[357,422.9],[335.9,434.7],[319.9,412.6],[304.1,416.7],[300.7,443.7],[276.5,443.4],[273.7,416.3],[258,411.9],[241.5,433.6],[220.7,421.2],[231.8,396.3],[220.4,384.7],[195.3,395.2],[183.5,374.1],[205.6,358.1],[201.5,342.3],[174.5,338.9],[174.8,314.7],[201.9,311.9],[206.3,296.2],[184.6,279.7],[197,258.9],[221.9,270],[233.5,258.6],[223,233.5],[244.1,221.7],[260.1,243.8]],"solid":true,"move":{"rotate":"smallAngle","pivot":[290,328.2]},"tap":"reverse"}],"draw":[{"id":"arrowClockwise","show":"rpm > 0 && !reverse","type":"line","points":[[186.4,212.1],[207,192],[228.6,178.6],[253.6,171.4],[281.4,170],[307,172.9],[337,179]],"color":"#231f1c","width":3.6,"dash":false,"curve":true,"arrow":true},{"id":"arrowAnticlockwise","show":"rpm > 0 && reverse","type":"line","points":[[337,179],[307,172.9],[281.4,170],[253.6,171.4],[228.6,178.6],[207,192],[186.4,212.1]],"color":"#231f1c","width":3.6,"dash":false,"curve":true,"arrow":true},{"id":"liveSpeed","type":"text","x":514.5,"y":638,"text":"{rpm}","size":20,"color":"#231f1c"},{"id":"drivenTag","type":"text","x":742,"y":578,"text":"{driven} turns a minute","size":20,"color":"#1f5f78"}],"erase":[{"id":"oldArrow","outline":[[181,211.5],[203,187.5],[226,173.5],[252.5,166],[281.5,164.5],[308,167.5],[320,165.5],[343,179],[320,188],[317,180],[306,178.5],[281,175.5],[255,177],[231,184],[210.5,196.5],[189,217]]},{"id":"oldSpeed","outline":[[499.5,626],[529.5,626],[529.5,651],[499.5,651]]}],"whatIf":[{"question":"What if the driver turns faster?","set":{"rpm":90},"answer":"The big gear speeds up too, but only to 45 turns a minute. It always has half the driver's speed, because 12 is half of 24."},{"question":"What if the driver turns the other way?","set":{"reverse":1},"answer":"The big gear changes direction as well. Two gears that touch always turn opposite ways, because the teeth move together where they meet."},{"question":"What if the driver stops?","set":{"rpm":0},"answer":"The big gear stops at the same moment. The teeth are locked together, so one gear cannot turn without the other."}],"checks":[{"claim":"At 60 turns a minute the big gear turns 30 times a minute","set":{"rpm":60},"after":0,"expect":"driven == 30"},{"claim":"After 2 seconds the driver has made 2 turns and the big gear 1 turn the other way","set":{"rpm":60,"reverse":0},"after":2,"expect":"abs(turns-2) < 0.05 && abs(bigAngle+360) < 9"},{"claim":"The same number of teeth passes the meeting point on both gears","set":{"rpm":90},"after":1.5,"expect":"smallAngle > 0 && abs(smallAngle/360*12 + bigAngle/360*24) < 0.001"},{"claim":"Reversing the driver reverses the big gear","set":{"rpm":60,"reverse":1},"after":1,"expect":"smallAngle < 0 && bigAngle > 0"},{"claim":"With the driver stopped nothing turns","set":{"rpm":0},"after":3,"expect":"smallAngle == 0 && bigAngle == 0 && driven == 0"}]}

# Reference: how a full scene is written
# Units
The photo is 1000 units wide and 679 units tall. x grows to the right, y grows DOWN. One image is the photo with a grid every 100 units; read positions from it, and small details from the clean photo.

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
            "drag":{"control":"load","from":[x,y],"to":[x,y],"restart":false}, "tap":"closed"}],
 "erase": [{"id":"oldrope","outline":[[x,y],...]}],
 "draw": [{"id":"rope","type":"line","points":[[F,F],[F,F]],"color":"#222222","width":4,"dash":false,"curve":false,"arrow":false,"alpha":F,"show":F,"under":false},
          {"id":"current","type":"flow","path":[[x,y],...],"color":"#1238e0","speed":F,"size":6,"spacing":34,"curve":false,"closed":true,"show":F},
          {"id":"light","type":"glow","x":F,"y":F,"radius":F,"color":"#ffc400","strength":F,"show":F},
          {"id":"spot","type":"dot","x":F,"y":F,"radius":F,"color":"#222222","show":F},
          {"id":"tag","type":"text","x":F,"y":F,"text":"{effort} N","size":26,"color":"#1238e0","show":F}],
 "whatIf": [{"question":"What if ...?","set":{"load":80},"answer":"What happens, and why, in 1-3 sentences."}],
 "checks": [{"claim":"Double the load needs double the effort","set":{"load":80},"after":0,"expect":"effort == 40"}]
}
F is a formula in a string, or a number. Leave out any field you do not need. outline, path, pivot, from and to take plain numbers only.

# Formulas
Operators + - * / % ^, comparisons, && || !, and a ? b : c. True is 1, false is 0. Functions: sin, cos, tan, asin, acos, atan, atan2, sqrt, abs, exp, log, sign, floor, ceil, round, hypot, min, max, mod, clamp, lerp, smoothstep, pulse. Constants pi and tau. Trigonometry is in radians; "rotate" is in degrees, clockwise on screen. pulse(phase, from, to) rises from 0 to 1 and back while phase (repeats every 1) is between from and to. smoothstep(from, to, x), clamp(x, low, high) and lerp(a, b, share) take their values in that order.
"t" is seconds since the start. "values" are worked out in order, so each may use controls, state and the values above it. "state" is for things with memory or momentum: "rate" is its change per second and may use controls, states and values. If a control changes the speed of a cycle, keep the phase as state (rate = speed); "t*speed" would jump when the control moves.

# How the picture works
- A part with "move" is cut out of the photo along its outline as ink (paper becomes see-through) and the gap is filled with paper. Everything inside the outline moves with it, so go around the part closely, about 4 units outside its ink (1 or 2 units if it is "solid", or a pale rim shows), and keep out lines and labels that belong to something else.
- dx, dy, rotate are measured from how the photo shows it, so they must be 0 (and scale 1) in the state the photo shows. Choose defaults that match the photo.
- Lines that connect a moving part to something fixed (ropes, rods, springs, light rays, wires) must stretch: "erase" the printed line and "draw" it again with formulas for its ends. Match its colour and thickness. Erase only that line, closely.
- "solid": true keeps the paper too. Use it for a filled part that must hide what is behind it.
- Order, from back to front: the healed photo, "draw" items with "under": true, parts in the order listed, then the other "draw" items. Ink inside two outlines belongs to the later part. A tap goes to the front part. Where two parts touch, let the outline follow the edge between them.
- A move scales, then turns about "pivot", then shifts by dx, dy; the pivot shifts with the part.
- Gaps are filled with the colour just outside the part, so a part cut out of a coloured area leaves that colour. For a level that rises and falls, give a "solid" part a scaleY with its pivot on the fixed end.
- "flow" is a stream of dots: current, blood, water, air. "speed" is units per second along the path, about 40-160; negative runs backwards; 0 shows nothing. "closed" joins the end to the start. The speed may change over time; the dots never jump. A line with "arrow" has its head at the last point.
- "tint" washes a colour over a part (0 to 1). "glow" is for light and heat.
- "text" is centred on x, y and has a white edge; {id} shows a control or value. Text on the photo is already there, so add only one or two live numbers, on empty paper. But if a control changes a number that is printed on the page, erase the printed one and draw it live, so that the page never shows a false number. The same goes for arrows and labels of something that stops: hide them while it is stopped.
- "drag" lets a finger move a part: from is where the part's handle is at the control's min, to is where it is at max. The part must follow the finger. If the part also moves by itself, such as a pendulum, set "restart": true and let the control set where it starts: time then waits until it is let go. "tap" flips a toggle.
- Limits: controls 5, state 12, values 40, parts 24, draw 40, erase 12, whatIf 5, checks 12, points 80.

# Your reply
This time write only the changes, not a full scene. If everything important is right, reply with only {"ok": true}. Otherwise fix it.
Reply with only a JSON object holding what changes:
{"set": {"parts":[{"id":"bob","outline":[...]}], "draw":[...], "values":[...], "checks":[...]}, "remove": {"draw":["id"]}}
Items in controls, state, values, parts, draw and erase are matched by id: the fields you give replace that item's fields, a field set to null is removed, and a new id adds an item. "values" keep their order; new ones go last. "whatIf" and "checks" are replaced as whole lists. Title, summary, confidence and unreadable can be set too.