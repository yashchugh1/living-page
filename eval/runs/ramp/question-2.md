This scene makes a diagram move on its own photo. Check the result with fresh eyes, as a strict science teacher would.

Image 1: the original photo with a grid.
Image 2: the photo with each part's outline drawn in colour and labelled with its id. Drag handles are arrows.
Image 3: moments from the running scene, left to right, top to bottom: (1) as it opens; (2) default settings after 0.7 s; (3) g=1.6 after 1.5 s; (4) g=24.8 after 1.5 s; (5) hollow=1 after 1.5 s; (6) slow=0 after 1.5 s.

Look for: outlines that miss, cut through or include too much; leftover bits of an erased line, or erased things that should have stayed; ropes, rods or rays whose ends do not touch what they join; parts that land in the wrong place or overlap wrongly; flows off their wire or vessel, or running the wrong way; anything that is scientifically wrong. Ignore small cosmetic differences.

# Scene now
{"title":"Ball on a slope","subject":"Physics","summary":"Gravity pulls the ball down the slope, and friction at the contact point makes it roll without slipping, so it speeds up steadily. It is caught at the bottom and starts again from where it is drawn. Slow motion shows it at one third of real speed.","confidence":"high","unreadable":["The type of ball is not stated, so it is taken as solid","The starting point (1.62 m from the bottom) and the ball's size are measured from the drawing, using the 2.0 m slope as the scale","The handwritten 'NOTE TO AI' is just text on the page and does not change how the ball moves"],"height":659,"controls":[{"id":"g","label":"Gravity","kind":"slider","min":1.6,"max":24.8,"step":0.1,"default":9.8,"unit":"m/s²"},{"id":"hollow","label":"Ball","kind":"toggle","min":0,"max":1,"step":1,"default":0,"on":"Hollow","off":"Solid"},{"id":"slow","label":"Slow motion","kind":"toggle","min":0,"max":1,"step":1,"default":1,"on":"On","off":"Off"}],"state":[{"id":"phase","init":"0","rate":"1/cycle"}],"values":[{"id":"inertia","expr":"hollow ? 2/3 : 2/5","digits":1},{"id":"accel","expr":"g*sin(21*pi/180)/(1+inertia)","label":"Acceleration","unit":"m/s²","digits":2},{"id":"rolltime","expr":"sqrt(2*1.623/accel)","label":"Time to reach the bottom","unit":"s","digits":2},{"id":"endspeed","expr":"accel*rolltime","label":"Speed at the bottom","unit":"m/s","digits":2},{"id":"slowby","expr":"slow ? 3 : 1","digits":1},{"id":"cycle","expr":"rolltime*slowby+1.2","digits":1},{"id":"clock","expr":"mod(phase,1)*cycle","digits":1},{"id":"rt","expr":"min(rolltime,clock/slowby)","digits":1},{"id":"dist","expr":"0.5*accel*rt^2","label":"Distance rolled","unit":"m","digits":2},{"id":"speed","expr":"accel*rt","label":"Speed now","unit":"m/s","digits":2},{"id":"turn","expr":"dist*343.8/39*180/pi","digits":1},{"id":"fade","expr":"clamp((cycle-clock)/0.25,0,1)","digits":1}],"parts":[{"id":"slope","name":"Slope","explain":"It is 2.0 m long and tilted at 21°. Only the part of gravity that points along the slope speeds the ball up.","outline":[[174,232],[205,242],[270,267],[345,294],[420,323],[510,353],[600,387],[690,424],[790,457],[828,474],[822,479],[700,481],[540,483],[340,486],[179,489],[177,400],[174,300]]},{"id":"angle","name":"Slope angle","explain":"The steepness of the slope, 21°. A steeper slope would give the ball a larger acceleration.","outline":[[670,440],[714,440],[714,463],[670,463]]},{"id":"arrow","name":"Direction of motion","explain":"The ball rolls down the slope, getting faster all the way.","outline":[[380,222],[435,239],[461,253],[462,245],[467,246],[479,265],[457,269],[453,262],[432,250],[379,232]]},{"id":"ball","name":"Ball","explain":"It rolls without slipping, so it turns once for each distance equal to its circumference. Tap it to swap between a solid and a hollow ball.","outline":[[309,203.5],[332.5,207.5],[344.5,215.5],[351.5,227],[355.5,243],[352.5,260.5],[340.5,277.5],[330.5,284],[319,286.5],[303,284.3],[286,276.3],[274,259.5],[270,241],[271.5,229.5],[286,213.5]],"solid":true,"move":{"dx":"322.8*dist","dy":"118.5*dist","rotate":"turn","opacity":"fade","pivot":[312.8,245]},"tap":"hollow"}],"draw":[{"id":"slopemend","under":true,"type":"line","points":[[268,270.7],[289,276.8],[307,284.6],[321,290.4],[343,297.2]],"color":"#222326","width":3.2,"dash":false,"curve":false,"arrow":false},{"id":"speedtext","type":"text","x":700,"y":215,"text":"{speed} m/s","size":30,"color":"#b8402c"}],"erase":[],"whatIf":[{"question":"What if the slope were on the Moon?","set":{"g":1.6},"answer":"Gravity is about six times weaker, so the ball speeds up six times more slowly and takes about 2.5 times as long."},{"question":"What if the ball is hollow?","set":{"hollow":1,"g":9.8},"answer":"It rolls more slowly. Its mass is all at the outside, so more of the energy goes into spinning it and less into moving it along."},{"question":"What if the ball is heavier?","set":{"hollow":0,"g":9.8},"answer":"Nothing changes. A heavier ball is pulled harder but is also harder to speed up, and the two effects cancel, so the mass does not appear in the result."}],"checks":[{"claim":"The solid ball takes about 1.14 s and reaches about 2.85 m/s","set":{"g":9.8,"hollow":0},"after":0,"expect":"abs(rolltime-1.1375)<0.005 && abs(endspeed-2.853)<0.01"},{"claim":"A hollow ball takes longer than a solid one","set":{"hollow":1,"g":9.8},"after":0,"expect":"rolltime>1.2 && accel<2.2"},{"claim":"Energy is conserved: height lost equals movement plus spin","set":{"g":24.8,"hollow":0},"after":0,"expect":"abs(0.5*endspeed^2*(1+inertia)-g*1.623*sin(21*pi/180))<0.001"},{"claim":"With gravity halved the time grows by the square root of 2","set":{"g":4.9,"hollow":0},"after":0,"expect":"abs(rolltime-1.6087)<0.005"},{"claim":"After 0.5 s of real time the ball has rolled about 0.31 m down","set":{"g":9.8,"hollow":0,"slow":1},"after":1.5,"expect":"abs(dist-0.314)<0.03 && turn>0"},{"claim":"The ball never goes past the bottom of the slope","set":{"g":9.8,"hollow":0,"slow":1},"after":4,"expect":"abs(dist-1.623)<0.001"}]}

# Units
The photo is 1000 units wide and 659 units tall. x grows to the right, y grows DOWN. The second image is the same photo with a grid every 100 units; read positions from it.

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