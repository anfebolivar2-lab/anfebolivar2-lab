// Código QR hecho en el celular: lo usan el panel, la cuenta del cliente y la etiqueta del operador
// Tamaño fijo (versión 4, corrección media): alcanza para una dirección de hasta 62 letras
function codigoQR(texto){
  const b=new TextEncoder().encode(texto),N=33;if(b.length>62)throw new Error('largo');
  const bits=[],pon=(v,n)=>{while(n--)bits.push(v>>n&1)};
  pon(4,4);pon(b.length,8);b.forEach(x=>pon(x,8));pon(0,Math.min(4,512-bits.length));while(bits.length%8)bits.push(0);
  const datos=[];for(let i=0;i<bits.length;i+=8)datos.push(parseInt(bits.slice(i,i+8).join(''),2));for(let i=0;datos.length<64;i++)datos.push(i%2?17:236);
  const ex=[],lg=[];for(let i=0,x=1;i<255;i++){ex[i]=x;lg[x]=i;x=x<<1^(x>127?285:0)}
  const por=(a,c)=>a&&c?ex[(lg[a]+lg[c])%255]:0;let gen=[1];for(let i=0;i<18;i++){const s=Array(gen.length+1).fill(0);gen.forEach((c,j)=>{s[j]^=c;s[j+1]^=por(c,ex[i])});gen=s}
  const bloque=d=>{const r=[...d,...Array(18).fill(0)];for(let i=0;i<32;i++){const c=r[i];if(c)gen.forEach((g,j)=>{r[i+j]^=por(g,c)})}return r.slice(32)};
  const p=[datos.slice(0,32),datos.slice(32)],c=p.map(bloque),todo=[];for(let i=0;i<32;i++)todo.push(p[0][i],p[1][i]);for(let i=0;i<18;i++)todo.push(c[0][i],c[1][i]);
  const m=Array.from({length:N},()=>Array(N).fill(null)),cuadro=(y,x,r,f)=>{for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(m[y+i]?.[x+j]!==undefined)m[y+i][x+j]=f(Math.max(Math.abs(i),Math.abs(j)))};
  for(let i=8;i<N-8;i++)m[6][i]=m[i][6]=+(i%2===0);
  for(const [y,x] of [[3,3],[3,N-4],[N-4,3]])cuadro(y,x,4,d=>+(d!==2&&d!==4));cuadro(26,26,2,d=>+(d!==1));m[N-8][8]=1;
  // Formato: corrección media con máscara 0
  const f=0b101010000010010;for(let i=0;i<15;i++){const v=f>>i&1;if(i<6)m[i][8]=v;else if(i<8)m[i+1][8]=v;else m[N-15+i][8]=v;if(i<8)m[8][N-1-i]=v;else if(i===8)m[8][7]=v;else m[8][14-i]=v}
  let k=0;for(let x=N-1,sube=true;x>0;x-=2,sube=!sube){if(x===6)x--;for(let i=0;i<N;i++){const y=sube?N-1-i:i;for(const z of [x,x-1])if(m[y][z]===null){const v=k<800?todo[k>>3]>>(7-k%8)&1:0;k++;m[y][z]=v^+((y+z)%2===0)}}}
  return m;
}
