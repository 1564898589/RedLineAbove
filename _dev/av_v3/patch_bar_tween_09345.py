import io

p = 'index.html'
with io.open(p, 'r', encoding='utf-8', newline='') as f:
    raw = f.read()
t = raw.replace('\r\n', '\n')

css_anchor = '</style>\n<script>\n/* HX.fx'
assert t.count(css_anchor) == 1, 'css anchor'
bar_css = '.hx-fx-bar{transition:width .38s cubic-bezier(.2,.7,.3,1)!important;}\n'
t = t.replace(css_anchor, bar_css + css_anchor, 1)

old_head = '  window.render=function(){\n    var b0=bannerSrc(),p0=portraitSrcs();\n    var r=origRender.apply(this,arguments);'
new_head = '''  var BAR_SEL=".bar>i,.ps-bar>i,.fac-bar>i";
  function barWidths(){
    var els=document.querySelectorAll(BAR_SEL),out=[];
    for(var i=0;i<els.length&&i<120;i++)out.push(els[i].style.width||"");
    out.n=els.length;return out;
  }
  function afterBars(prev){
    if(!prev||!prev.length)return 0;
    var els=document.querySelectorAll(BAR_SEL),n=0;
    for(var i=0;i<els.length&&i<prev.length&&i<120;i++){
      var oldW=prev[i],el=els[i],target=el.style.width||"";
      if(oldW&&target&&oldW!==target){
        el.style.width=oldW;void el.offsetWidth;el.classList.add("hx-fx-bar");
        (function(elm,tw){requestAnimationFrame(function(){requestAnimationFrame(function(){elm.style.width=tw;setTimeout(function(){elm.classList.remove("hx-fx-bar");},420);});});})(el,target);
        n++;
      }
    }
    return n;
  }
  window.render=function(){
    var b0=bannerSrc(),p0=portraitSrcs(),bw=barWidths();
    var r=origRender.apply(this,arguments);
    try{afterBars(bw);}catch(e){}'''
assert t.count(old_head) == 1, 'render head anchor'
t = t.replace(old_head, new_head, 1)

old_tail = 'window.HX.fx={version:"0.93.45"};'
new_tail = 'window.HX.fx={version:"0.93.45",afterBars:afterBars,_barWidths:barWidths};'
assert t.count(old_tail) == 1, 'export anchor'
t = t.replace(old_tail, new_tail, 1)

with io.open(p, 'w', encoding='utf-8', newline='') as f:
    f.write(t.replace('\n', '\r\n'))
print('bar tween written ok')
