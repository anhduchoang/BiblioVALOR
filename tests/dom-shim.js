// Minimal stand-in for the browser DOM, enough to render every screen in Node and catch errors.
class Node_ { constructor(){ this.children=[]; this.listeners={}; this.attrs={}; this.style={}; this.dataset={}; this._text=''; this.parentNode=null; this.classList={add(){},remove(){},toggle(){}}; }
  append(...c){ for(const x of c){ const n = typeof x==='string'? new Text_(x): x; n.parentNode=this; this.children.push(n);} }
  appendChild(c){ this.append(c); return c; }
  remove(){ if(this.parentNode) this.parentNode.children=this.parentNode.children.filter(x=>x!==this); }
  setAttribute(k,v){ this.attrs[k]=String(v); } getAttribute(k){ return this.attrs[k]; }
  addEventListener(t,f){ (this.listeners[t] ||= []).push(f); }
  set innerHTML(v){ this.children=[]; this._html=v; } get innerHTML(){ return this._html||''; }
  set textContent(v){ this.children=[]; this._text=String(v);} get textContent(){ return this._text + this.children.map(c=>c.textContent).join(''); }
  get firstChild(){ return this.children[0]; }
  focus(){} select(){} click(){ (this.listeners.click||[]).forEach(f=>f({currentTarget:this,target:this,stopPropagation(){},preventDefault(){}})); }
  querySelectorAll(){ return []; } getBoundingClientRect(){ return {left:0,top:0,width:1000,height:700}; } setPointerCapture(){}
  closest(){ return null; }
}
class Text_ extends Node_ { constructor(t){ super(); this._text=t; } }
class El extends Node_ { constructor(tag){ super(); this.tagName=tag.toUpperCase(); this.value=''; this.checked=false; this.disabled=false; } }
class Tpl extends El { constructor(){ super('template'); this.content={ firstChild: new El('svg') }; } }
globalThis.Node = Node_;
globalThis.document = { createElement:(t)=> t==='template'? new Tpl(): new El(t), createElementNS:(ns,t)=>new El(t), createTextNode:(t)=>new Text_(t), body:new El('body'), getElementById:(id)=> (globalThis.__els[id] ||= new El('div')), querySelectorAll:()=>[], execCommand(){} };
globalThis.__els = {};
globalThis.localStorage = (()=>{ const m=new Map(); return { getItem:k=>m.get(k)??null, setItem:(k,v)=>m.set(k,String(v)), removeItem:k=>m.delete(k) }; })();
globalThis.location = { hash: '' };
globalThis.history = { replaceState(_, __, h){ location.hash = h; } };
globalThis.addEventListener = ()=>{};
globalThis.scrollTo = ()=>{};
globalThis.window = globalThis;
// navigator exists in node 22
