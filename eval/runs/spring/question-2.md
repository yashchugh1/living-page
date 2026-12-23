This scene makes a diagram move on its own photo. Check the result with fresh eyes, as a strict science teacher would.

Image 1: the original photo with a grid.
Image 2: the photo with each part's outline drawn in colour and labelled with its id. Drag handles are arrows.
Image 3: moments from the running scene, left to right, top to bottom: (1) as it opens; (2) default settings after 0.7 s; (3) pull=0 after 1.5 s; (4) air=1 after 1.5 s.

Look for: outlines that miss, cut through or include too much; leftover bits of an erased line, or erased things that should have stayed; ropes, rods or rays whose ends do not touch what they join; parts that land in the wrong place or overlap wrongly; flows off their wire or vessel, or running the wrong way; anything that is scientifically wrong. Ignore small cosmetic differences.

# Scene now
{"title":"Mass bouncing on a spring","subject":"Physics","summary":"Pulled below its rest position, the 2 kg block is tugged back up by the stretched spring, overshoots, and is pulled down again by its weight, so it bounces at real speed, once every 0.89 seconds. Drag the block down and pause: it lets go by itself. The spring's own mass is ignored.","confidence":"high","unreadable":["The scale is not printed; the bounce arrow is taken as 10 cm above and 10 cm below the rest position","Gravity is taken as 9.8 N/kg","The strength of the air drag is an assumed value"],"height":760,"controls":[{"id":"pull","label":"Pull down by","kind":"slider","min":0,"max":10,"step":0.5,"default":10,"unit":"cm"},{"id":"air","label":"Air drag","kind":"toggle","min":0,"max":1,"step":1,"default":0,"on":"On","off":"Ignored"}],"state":[{"id":"last","init":"10","rate":"(pull-last)/0.15"},{"id":"amp","init":"10","rate":"abs(pull-last)>0.05 ? 12*(pull-amp) : (air ? -0.3*amp : 0)"},{"id":"ph","init":"-1.5707963","rate":"abs(pull-last)>0.05 ? -12*(mod(ph+pi,tau)-pi) : sqrt(100/2-(air ? 0.09 : 0))"}],"values":[{"id":"pos","expr":"amp*cos(ph)","label":"Below rest position","unit":"cm","digits":0},{"id":"period","expr":"tau/sqrt(100/2-(air ? 0.09 : 0))","label":"Time for one bounce","unit":"s","digits":2},{"id":"springForce","expr":"2*9.8+100*pos/100","label":"Spring pulls up with","unit":"N","digits":0},{"id":"down","expr":"10*pos","digits":1}],"parts":[{"id":"ceiling","name":"Fixed support","explain":"Holds the top of the spring still, so only the bottom of the spring can move.","outline":[[322,104],[338,84],[668,78],[671,109],[600,113],[322,117]]},{"id":"spring","name":"Spring","explain":"k = 100 N/m means each extra centimetre of stretch adds 1 newton of pull. At rest it is already stretched 19.6 cm, which is just enough to hold up the block.","outline":[[491,115],[500.5,115],[501,136],[543,146],[546,366],[506,380],[506,403],[494,403],[493,380],[450,350],[450,165],[490,146]]},{"id":"block","name":"2 kg block","explain":"Its weight is 19.6 N. Below the rest position the spring pulls harder than this and the block speeds up upwards; above it the weight wins. Drag it down and it lets go.","outline":[[428.5,405.5],[571,403.5],[573,512.5],[433,515],[430.5,470]],"move":{"dy":"down"},"drag":{"control":"pull","from":[500,461],"to":[500,561]}},{"id":"rest","name":"Rest position","explain":"Where the spring's pull exactly balances the weight. The block is moving fastest as it passes this line.","outline":[[579,451],[705,450],[705,463],[579,464]]},{"id":"arrow","name":"Bounce range","explain":"The middle of the block travels as far above the rest position as it was pulled below it.","outline":[[364,356],[374,356],[382,380],[376,440],[377,540],[383,550],[372,568],[360,549],[366,540],[364,440],[358,380]]}],"draw":[{"id":"coil","type":"line","points":[[495.7,112],[495,140.7],[517,"148+0.031*down"],[535.7,"150.7+0.043*down"],[498,"160.7+0.085*down"],[474,"170+0.125*down"],[456.4,"172.9+0.137*down"],[477,"177+0.154*down"],[498,"184.3+0.186*down"],[537.9,"194.3+0.228*down"],[496.4,"202+0.261*down"],[477,"211.4+0.301*down"],[458.6,"214.3+0.313*down"],[498,"226.4+0.365*down"],[508.6,"230+0.38*down"],[539.3,"236.4+0.407*down"],[498,"245+0.444*down"],[480,"251.4+0.471*down"],[459.3,"255.7+0.489*down"],[498,"265.7+0.532*down"],[513,"271.4+0.556*down"],[539.3,"277.9+0.584*down"],[511,"286.4+0.62*down"],[483,"292+0.644*down"],[455.7,"298.6+0.672*down"],[498,"307.9+0.711*down"],[520,"314.3+0.739*down"],[540.7,"320+0.763*down"],[499,"329.3+0.803*down"],[477,"338.6+0.842*down"],[458.6,"343.6+0.863*down"],[498,"351.4+0.897*down"],[521.4,"357+0.92*down"],[538.6,"362+0.942*down"],[515.7,"371.4+0.982*down"],[499.3,"375.7+down"],[498.6,"389.3+down"],[500.7,"408.5+down"]],"color":"#ebe9da","width":4.2,"dash":false,"curve":false,"arrow":false}],"erase":[{"id":"oldSpring","outline":[[490.5,115],[500.5,115],[501,136],[543,144],[546,366],[506,381],[506,404],[493.5,404.3],[493,380],[451,352],[450,165],[490,147]]}],"whatIf":[{"question":"What if you pull it down only half as far?","set":{"pull":5},"answer":"It bounces half as far, but one bounce still takes 0.89 seconds. The pull back is weaker by exactly as much as the distance is shorter."},{"question":"What if there is air drag?","set":{"air":1},"answer":"Each bounce is a little smaller than the last because the air takes away energy. The block finally hangs still at the rest position."},{"question":"What if you do not pull it at all?","set":{"pull":0},"answer":"It just hangs still. At the rest position the spring pulls up with 19.6 N and gravity pulls down with 19.6 N, so nothing makes it move."}],"checks":[{"claim":"At the rest position, as in the photo, the spring's pull equals the block's weight of 19.6 N","set":{},"after":0,"expect":"abs(pos) < 0.01 && abs(springForce-19.6) < 0.01"},{"claim":"A quarter of a 0.89 s bounce later it is 10 cm below the rest position","set":{},"after":0.222,"expect":"pos > 9.7"},{"claim":"Half a bounce after that it is 10 cm above the rest position","set":{},"after":0.667,"expect":"pos < -9.7"},{"claim":"Pulling half as far halves the bounce but does not change the time for one bounce","set":{"pull":5},"after":6,"expect":"abs(amp-5) < 0.1 && abs(period-0.889) < 0.005"},{"claim":"With no pull the block hangs still","set":{"pull":0},"after":3,"expect":"abs(pos) < 0.05"},{"claim":"With air drag the bounce dies away","set":{"air":1},"after":15,"expect":"amp < 0.3"}]}

# Units
The photo is 1000 units wide and 760 units tall. x grows to the right, y grows DOWN. The second image is the same photo with a grid every 100 units; read positions from it.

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