// Anzeigen im Battle Royale: Papier, Tusche und harte Schatten wie im übrigen Spiel.
export const STYLE = `
#royaleHud{--m:clamp(178px,22vmin,208px);--edge:16px;position:absolute;inset:0;pointer-events:none;font-family:Fredoka,sans-serif;color:var(--ink)}
#royaleHud[hidden],#royaleHud [hidden]{display:none}
.rCard{background:var(--paper);border:3px solid var(--ink);border-radius:18px;box-shadow:0 5px var(--ink)}
#rStorm{position:absolute;inset:0;opacity:0;transition:opacity 350ms;background:radial-gradient(ellipse at center,transparent 42%,#8a35e066 72%,#4c1c8ce0 108%);box-shadow:inset 0 0 0 5px #d79bffcc}
#rStorm::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(102deg,transparent 0 46px,#e2b8ff30 46px 50px,transparent 50px 118px);background-size:300% 100%;-webkit-mask:radial-gradient(ellipse at center,transparent 38%,#000 85%);mask:radial-gradient(ellipse at center,transparent 38%,#000 85%)}
#rStorm.on{opacity:1;animation:rGale 1.1s ease-in-out infinite alternate} @keyframes rGale{to{opacity:.72}} .calm #rStorm.on{animation:none}
body.royale #cross::before,body.royale #cross::after{content:'';position:absolute;left:50%;top:50%;width:0;height:0;opacity:0}
body.royale #cross.hit{transform:scale(1.25);border-color:var(--paper);border-radius:50%} body.royale #cross.hit::before,body.royale #cross.hit::after{opacity:1;width:44px;height:4px;margin:-2px -22px;border-radius:2px;background:linear-gradient(90deg,#fff 32%,transparent 32% 68%,#fff 68%);filter:drop-shadow(0 0 0 #1b1f3b) drop-shadow(0 1px 0 #1b1f3b) drop-shadow(0 -1px 0 #1b1f3b);transform:rotate(45deg)} body.royale #cross.hit::after{transform:rotate(-45deg)}
body.royale #cross.kill{transform:scale(1.5);border-color:#ff435e;border-radius:50%} body.royale #cross.kill::before,body.royale #cross.kill::after{opacity:1;width:56px;height:7px;margin:-3.5px -28px;border-radius:3px;background:linear-gradient(90deg,#ff435e 36%,transparent 36% 64%,#ff435e 64%);filter:drop-shadow(0 1px 0 #1b1f3b) drop-shadow(0 -1px 0 #1b1f3b);transform:rotate(45deg)} body.royale #cross.kill::after{transform:rotate(-45deg)}
/* Große Meldungen bleiben zwischen den Karten am Rand. Ist dafür kein Platz, rücken sie darunter. */
body.royale:not(.touch) #say{max-width:calc(100vw - 2*(clamp(178px,22vmin,208px) + 54px));font-size:min(4vw,6vh);text-wrap:balance;top:max(31%,calc(var(--inset-top) + 112px + 1.6em))} body.royale:not(.touch) #say.big{font-size:min(6vw,10.5vh)}
@media (max-width:760px){body.royale:not(.touch) #say{top:max(48%,calc(clamp(178px,22vmin,208px) + 200px));max-width:90vw}}
#rSide{position:absolute;right:var(--edge);top:var(--edge);width:var(--m);display:grid;gap:11px}
#rMap{position:relative;padding:5px;aspect-ratio:1}
#rMap canvas{display:block;width:100%;height:100%;border-radius:11px;box-shadow:0 0 0 2.5px var(--ink)}
#rMap kbd{position:absolute;left:-9px;bottom:-9px;font-size:13px}
#rZone{position:relative;padding:5px 11px 11px;line-height:1.12;overflow:hidden}
#rZone p{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0;font-size:14px;font-weight:600;white-space:nowrap}
#rZone p b{font:400 21px/1.1 Titan,sans-serif;font-variant-numeric:tabular-nums}
#rZone p+p{font-size:13px} #rZone p+p b{font-size:15px}
#rZone i{position:absolute;inset:auto 0 0;height:6px;background:#9364dc;transform-origin:left}
#rZone.moving{background:#e2ccff}
#rZone.hot{background:#ff5267;color:#fff} #rZone.hot i{background:#ffd45e}
#rBig{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(86dvh - 74px,92vw);padding:0 12px 12px;border-width:4px;border-radius:26px;box-shadow:0 8px var(--ink);z-index:3}
#rBig header{display:flex;align-items:center;justify-content:space-between;padding:9px 5px 8px}
#rBig h3{margin:0;font:400 clamp(20px,3.4vmin,30px)/1.1 Titan,sans-serif}
#rBig header span{font-size:15px;font-weight:600} #rBig kbd,#rPrompt kbd{margin-right:5px}
#rBig canvas{display:block;width:100%;aspect-ratio:1;border-radius:15px;box-shadow:0 0 0 3px var(--ink)}
#rShield{position:relative;height:15px;width:min(230px,24vw);margin-top:6px;border:3px solid var(--ink);border-radius:9px;background:#3a2a4d;overflow:hidden}
#rShield i{position:absolute;inset:0;background:linear-gradient(#ffffff55 34%,transparent 34%) #4f9bff;transform-origin:left;transform:scaleX(0)}
#rSlots{position:absolute;bottom:max(20px,var(--inset-bottom));right:clamp(214px,24vw,262px);display:flex;gap:9px}
#rSlots div{position:relative;width:64px;height:64px;background:color-mix(in srgb,var(--r,#fff6e3) 34%,#fff6e3);border:3px solid var(--ink);border-radius:15px;box-shadow:inset 0 -6px var(--r,#d9cbb0),0 4px var(--ink);transition:transform 120ms cubic-bezier(.23,1,.32,1)}
#rSlots div.empty{background:#fff6e366;box-shadow:0 4px #1b1f3b55;border-color:#1b1f3b99}
#rSlots div.on{transform:translateY(-7px) scale(1.08);outline:3px solid #ffd45e}
#rSlots img{width:100%;height:100%;object-fit:contain;padding:1px 2px 5px}
#rSlots .pouch{--r:#ff84ad} #rSlots .pouch:last-child{--r:#4f9bff} #rSlots .pouch:nth-child(4){margin-left:11px}
#rSlots .pouch.empty{background:#fff6e366} #rSlots .pouch.empty img{opacity:.38;filter:grayscale(1)}
#rSlots .pouch b{position:absolute;right:-5px;bottom:-8px;min-width:25px;padding:0 5px;border:3px solid var(--ink);border-radius:12px;background:#fff6e3;color:var(--ink);font:400 16px/20px Titan,sans-serif;text-align:center} #rSlots .pouch b:empty{display:none}
#rSlots .need{outline:4px solid #ff4060}
#rSip{position:absolute;left:50%;top:calc(60% + 66px);transform:translateX(-50%);padding:5px 20px 14px;font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden} #rSip i{position:absolute;inset:auto 0 0;height:8px;background:#35d0c8;transform-origin:left}
#rSlots kbd{position:absolute;left:-7px;top:-9px;font-size:12px}
#rName{position:absolute;bottom:103px;right:calc(clamp(214px,24vw,262px) + 157px);width:210px;text-align:center;font-weight:700;font-size:16px;color:var(--paper);-webkit-text-stroke:4.5px var(--ink);paint-order:stroke fill}
#rPrompt{position:absolute;left:50%;top:60%;transform:translateX(-50%);display:flex;align-items:center;gap:9px;padding:5px 16px 7px 11px;font-size:18px;font-weight:700;white-space:nowrap}
#rPrompt img{width:46px;height:46px;border-radius:11px;background:color-mix(in srgb,var(--r) 45%,white);border:2.5px solid var(--ink)}
#rPrompt span{display:grid;line-height:1.15} #rPrompt small{font-size:13px;font-weight:600;opacity:.82}
#rWatch{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);padding:8px 18px 10px;font-size:17px;font-weight:600;text-align:center;width:max-content;max-width:92vw}
#rWatch b{font:400 20px Titan,sans-serif}
body.royale #weaponBox{display:none} body.royale #arms{grid-template-columns:repeat(2,minmax(0,1fr));width:clamp(168px,20vw,220px)}
body.royale:not(.touch) #feed{top:calc(clamp(178px,22vmin,208px) + 138px)}
body.royale #scores{display:none} body.royale:not(.touch) #timer{left:50%;right:auto;transform:translateX(-50%)}
body.royale:not(.touch) #hintLine{bottom:182px} @media (max-width:980px),(max-height:640px){body.royale:not(.touch) #feed div:not(.questDone):nth-last-child(n+2){display:none}} body.royale #game:has(#rPrompt:not([hidden])) #hintLine{display:none}
@media (max-width:980px){#rSlots{right:16px;bottom:138px;gap:7px}#rSlots div{width:54px;height:54px}#rName{right:149px;bottom:210px;width:176px;font-size:14px}body.royale:not(.touch) #hintLine{bottom:252px}} @media (max-width:980px) and (max-height:700px){body.royale:not(.touch) #hintLine{top:98px;bottom:auto;max-width:46vw;font-size:13.5px;text-wrap:balance} body.royale:not(.touch) #game:has(#event:not([hidden])) #hintLine{display:none}}
@media (max-width:980px){body:not(.touch) #rPrompt{top:51%}body:not(.touch) #rSip{top:calc(51% + 66px)}}
@media (max-height:480px){body:not(.touch) #rSlots{right:206px;bottom:16px;gap:6px}body:not(.touch) #rSlots div{width:44px;height:44px}body:not(.touch) #rName{display:none}}
@media (max-width:600px){body.royale .gauge{width:38vw}}
@media (max-height:560px){#rZone p:nth-of-type(2){display:none}body.royale:not(.touch) #feed{top:calc(clamp(178px,22vmin,208px) + 112px)}}
/* Handy, immer quer: links oben Karte, links unten Stick, unten Mitte Leben und Plätze, rechts die Knöpfe.
   --mid rückt die Mitte nach links, wenn die Knöpfe sonst zu nahe kommen. */
body.royale.touch{--u:clamp(.82px,.26vmin,1.3px);--low:max(9px,var(--inset-bottom));--cell:clamp(31px,min(13vh,calc((100vw - 337*var(--u) - 96px - var(--inset-left) - var(--inset-right))/5)),58px);--row:calc(5*var(--cell) + 32px);--mid:min(50vw,calc(100vw - 14px - 217*var(--u) - var(--inset-right) - var(--row)/2))}
body.touch #rSide{--m:clamp(120px,33vmin,190px);left:max(10px,var(--inset-left));right:auto;top:calc(max(10px,var(--inset-top)));gap:7px}
body.touch #rMap{padding:3px;border-radius:15px;pointer-events:auto;touch-action:none} body.touch #rMap::after{content:'';position:absolute;inset:-6px}
body.touch #rZone{padding:2px 7px 8px;border-radius:12px;box-shadow:0 3px var(--ink)} body.touch #rZone p{gap:4px;font-size:11px} body.touch #rZone p b{font-size:13px} body.touch #rZone i{height:5px}
body.touch #rSlots{bottom:var(--low);left:var(--mid);right:auto;translate:-50% 0;gap:6px;width:max-content} body.touch #rSlots .pouch:nth-child(4){margin-left:8px}
body.touch #rSlots div{width:var(--cell);height:var(--cell);border-radius:12px;pointer-events:auto;touch-action:none} body.touch #rSlots div::after{content:'';position:absolute;inset:-8px -5px}
body.touch #rSlots div.on{transform:translateY(-3px) scale(1.05)} body.touch #rSlots .pouch b{min-width:21px;right:-4px;bottom:-5px;border-width:2px;font-size:13px;line-height:16px}
body.touch #rSlots kbd,body.touch #rPrompt kbd,body.touch #rMap kbd,body.touch #rBig kbd,body.touch #rName{display:none}
body.royale.touch #vitals{top:auto;bottom:calc(var(--low) + var(--cell) + 10px);left:var(--mid);translate:-50% 0;width:var(--row);gap:7px;align-items:center} body.royale.touch #vitals>div{flex:1}
body.royale.touch #body{width:30px;height:42px} body.royale.touch .gauge{width:100%;height:21px;margin:0;border-width:2.5px;border-radius:9px} body.royale.touch .gauge b{left:8px;top:0;font-size:14px;line-height:16px;-webkit-text-stroke-width:3px}
body.royale.touch .gauge.thin,body.royale.touch #rShield{width:100%;height:10px;margin-top:3px;border-width:2.5px;border-radius:6px}
body.touch #rPrompt,body.touch #rSip{top:auto;bottom:calc(var(--low) + var(--cell) + 63px);left:var(--mid);border-width:2.5px;border-radius:13px;box-shadow:0 3px var(--ink)}
body.touch #rPrompt{padding:2px 11px 3px 6px;gap:7px;font-size:14px;pointer-events:auto;touch-action:none} body.touch #rPrompt img{width:30px;height:30px;border-width:2px;border-radius:8px} body.touch #rPrompt small{font-size:11px}
body.touch #rSip{padding:3px 15px 10px;font-size:14px} body.touch #rSip i{height:6px} body.touch #rSip:not([hidden])~#rPrompt{display:none}
body.touch #rBig{display:flex;align-items:stretch;gap:12px;width:max-content;max-width:96vw;padding:8px;border-width:3px;border-radius:20px;box-shadow:0 5px var(--ink);pointer-events:auto;touch-action:none}
body.touch #rBig[hidden]{display:none} body.touch #rBig header{order:1;flex-direction:column;align-items:flex-start;width:min(130px,19vw);padding:6px 4px} body.touch #rBig canvas{width:calc(100dvh - 36px - var(--inset-bottom));max-width:72vw;height:auto;align-self:center;border-radius:12px}
body.touch #rBig header span{padding:7px 14px 9px;background:var(--yellow);border:2.5px solid var(--ink);border-radius:12px;box-shadow:0 3px var(--ink)}
body.royale.touch #pauseKey{top:calc(10px + var(--inset-top));left:auto;right:max(12px,var(--inset-right))}
body.royale.touch #feed{top:calc(12px + var(--inset-top));right:calc(max(12px,var(--inset-right)) + 54px);max-width:calc(50vw - 130px);font-size:12px;gap:3px} body.royale.touch #feed div{min-height:26px;padding:0 9px} body.royale.touch #feed img{width:22px;height:22px} body.royale.touch #feed div:nth-last-child(n+3){display:none}
body.royale.touch #timer{left:50%;right:auto;transform:translateX(-50%)} body.touch #rWatch{bottom:calc(var(--low) + 6px);font-size:15px;pointer-events:none}
body.royale.touch #hintLine{max-width:44vw} body.royale.touch #say{font-size:min(3.4vw,6.2vh);max-width:58vw} body.royale.touch #say.big{font-size:min(5.2vw,10vh)} body.royale #touch #stick{bottom:calc(var(--low) + 7px)}
@media (min-height:500px){body.touch #rZone p{font-size:13px} body.touch #rZone p b{font-size:16px}}
@media (prefers-reduced-motion:reduce){#rSlots div{transition:none}}
`;
