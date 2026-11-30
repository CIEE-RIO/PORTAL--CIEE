import { createDashboardFilter } from "../../js/dashboard-unit-filter.js?v=2";
import { chartPalette, chartYearColor } from "../../js/chart-palette.js";
import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { initializeFirestore, memoryLocalCache, doc, setDoc, deleteDoc, onSnapshot, collection, getDocFromServer, getDocsFromServer, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig={apiKey:"AIzaSyAyv5DOuqbtehhRS31PcNrXO6FzJ230mpg",authDomain:"dash-desligamento.firebaseapp.com",projectId:"dash-desligamento",storageBucket:"dash-desligamento.firebasestorage.app",messagingSenderId:"228868222017",appId:"1:228868222017:web:24388638215f34690faac0",measurementId:"G-CM52929TBL"};const app=getApps().some(item=>item.name==="desligamentos")?getApp("desligamentos"):initializeApp(firebaseConfig,"desligamentos");const db=initializeFirestore(app,{localCache:memoryLocalCache()},"default");let raw={estagio:[],aprendiz:[]},data={estagio:[],aprendiz:[]},active='estagio',charts={},labelObservationsByProgram={estagio:{},aprendiz:{}},demandaMensal={estagio:{},aprendiz:{}};const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'],mmap={jan:1,janeiro:1,fev:2,fevereiro:2,mar:3,marco:3,'março':3,abr:4,abril:4,mai:5,maio:5,jun:6,junho:6,jul:7,julho:7,ago:8,agosto:8,set:9,setembro:9,out:10,outubro:10,nov:11,novembro:11,dez:12,dezembro:12};const navy=chartPalette[0];const el=id=>document.getElementById(id),fmtInt=new Intl.NumberFormat('pt-BR'),fmtPct=v=>isFinite(v)?(v*100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%':'-';const defs=[['graficoTotal','Percentual Total de Desligamento','total','Total de Desligamentos','% Total'],['graficoAnt','Percentual de Desligamento Antecipado','ant','Desligamento Antecipado','% Desl. Antecipado'],['graficoTer','Percentual de Desligamento por Termino','ter','Desligamento por Término','% Deslig. por Término']];
const companyFilter = createDashboardFilter(el('modeloFilter'), update);
const yearFilter = createDashboardFilter(el('anoFilter'), update);
const monthFilter = createDashboardFilter(el('mesFilter'), update);
const unitFilter = createDashboardFilter(el('unidadeFilter'), update);

el('chartsArea').innerHTML=defs.map(d=>`<div class="col-12"><div class="cardx p-3 p-lg-4"><div class="d-flex justify-content-between"><h2 class="h5 fw-bold">${d[1]}</h2><button class="btn btn-outline-primary btn-chart-png" data-chart-id="${d[0]}" data-file-name="${d[0]}.png">PNG</button></div><div class="small-help mb-2">Comparativo Mensal</div><div id="legend${d[0]}" class="custom-legend"></div><div id="years${d[0]}" class="year-top d-none"></div><div class="chart-wrap"><canvas id="${d[0]}"></canvas></div><div class="ativos-wrap"><div class="ativos-title">Total de Ativos</div><div id="ativos${d[0]}" class="ativos-grid"></div></div></div></div>`).join('');
function norm(v){return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}function get(r,ns){const ks=Object.keys(r||{});for(const n of ns){const f=ks.find(k=>norm(k)===norm(n));if(f!==undefined)return r[f]}return null}function num(v){if(v==null||v==='')return null;if(typeof v==='number')return isFinite(v)?v:null;let s=String(v).trim(),p=s.includes('%');s=s.replace(/%/g,'').replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.replace(/\./g,'').replace(',','.');else if(s.includes(','))s=s.replace(',','.');s=s.replace(/[^0-9.\-]/g,'');const n=Number(s);return isFinite(n)?(p?n/100:n):null}function mnum(v){if(v==null||v==='')return null;if(typeof v==='number')return v>=1&&v<=12?v:null;const s=norm(v);if(mmap[s])return mmap[s];const d=s.match(/\d{1,2}/);if(d){const n=Number(d[0]);if(n>=1&&n<=12)return n}return null}
function normalize(arr,p){return arr.map((r,i)=>{const inferredPrograma=String(r?.programa??p??'').toLowerCase().trim()||p;const m=mnum(r?.mesNum??r?.mes??get(r,['MÊS','MES','Mês','Mes']));let ano=Number(r?.ano??get(r,['ANO','Ano']));if(!isFinite(ano)||!ano)ano=2026;return{_idx:i,programa:inferredPrograma,_original:r,unidade:String(r?.unidade??get(r,['UNIDADE','Unidade'])??''),modelo:String(r?.modelo??get(r,['MODELO EMPRESA','MODELO','Modelo'])??''),ano,mesNum:m,mes:m?months[m-1]:String(r?.mes??''),ativos:num(r?.ativos??get(r,['ATIVOS'])),ant:num(r?.ant??get(r,['DESLIGAMENTO ANTECIPADO'])),ter:num(r?.ter??get(r,['DESLIGAMENTO POR TÉRMINO','DESLIGAMENTO POR TERMINO'])),total:num(r?.total??get(r,['TOTAL DE DESLIGAMENTOS'])),pctTotal:num(r?.pctTotal??get(r,['% TOTAL'])),pctAnt:num(r?.pctAnt??get(r,['%  DESL. ANTECIPADO','% DESL. ANTECIPADO'])),pctTer:num(r?.pctTer??get(r,['% DESLIG. POR TÉRMINO','% DESLIG. POR TERMINO']))}})}function normAll(){data.estagio=normalize(raw.estagio,'estagio');data.aprendiz=normalize(raw.aprendiz,'aprendiz')}function rows(){return data[active]||[]}function uniq(a){return[...new Set(a.filter(v=>v!==null&&v!==undefined&&v!==''))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR',{numeric:true}))}

function updFilters() {
  const records = rows();
  companyFilter.setOptions(uniq(records.map(row => row.modelo)));
  yearFilter.setOptions(uniq(records.map(row => row.ano)));
  monthFilter.setOptions(uniq(records.map(row => row.mesNum).filter(Boolean)), value => months[value - 1]);
  unitFilter.setOptions(uniq(records.map(row => row.unidade)));
}

function filt({ ignoreAno = false } = {}) {
  const modelos = companyFilter.selected();
  const anos = yearFilter.selected();
  const meses = monthFilter.selected();
  const unidades = unitFilter.selected();
  const q = norm(el('searchInput').value);
  return rows().filter(row => {
    if (modelos.size && !modelos.has(row.modelo)) return false;
    if (!ignoreAno && anos.size && !anos.has(String(row.ano))) return false;
    if (meses.size && !meses.has(String(row.mesNum))) return false;
    if (unidades.size && !unidades.has(row.unidade)) return false;
    return !q || norm([row.unidade, row.modelo, row.ano, row.mes, JSON.stringify(row._original)].join(' ')).includes(q);
  });
}

function color(year) {
  return chartYearColor(year, rows().map(row => row.ano));
}

function barFill(year) {
  return color(year) + 'AA';
}

function barBorder(year) {
  return color(year);
}

function alignLabel(ctx){if(ctx.dataset.yAxisID!=='y1')return 'center';const y=String(ctx.dataset.year);return y==='2026'?'top':y==='2025'?'bottom':ctx.datasetIndex%2?'bottom':'top'}
function agg(arr,metric){const mp=new Map();arr.forEach(r=>{if(!r.ano||!r.mesNum)return;const ativos=r.ativos||0;let val=metric==='total'?(r.total||0):metric==='ant'?(r.ant||0):(r.ter||0);const k=`${r.ano}|${r.mesNum}`;if(!mp.has(k))mp.set(k,{ano:r.ano,mes:r.mesNum,val:0,ativos:0});const it=mp.get(k);it.val+=val;it.ativos+=ativos});const res={};for(const it of mp.values()){res[it.ano]??={bar:Array(12).fill(null),pct:Array(12).fill(null),ativos:Array(12).fill(null)};res[it.ano].bar[it.mes-1]=it.val;res[it.ano].pct[it.mes-1]=it.ativos?it.val/it.ativos:null;res[it.ano].ativos[it.mes-1]=it.ativos}return res}function datasets(g,col,pct){const out=[];Object.keys(g).sort((a,b)=>Number(b)-Number(a)).forEach(y=>{const c=color(y);out.push({type:'bar',label:`${col} ${y}`,year:y,data:g[y].bar,backgroundColor:barFill(y),borderColor:barBorder(y),yAxisID:'y',borderWidth:1,order:2});out.push({type:'line',label:`${pct} ${y}`,year:y,data:g[y].pct,borderColor:c,backgroundColor:c,tension:.28,pointRadius:4,borderWidth:3,yAxisID:'y1',spanGaps:true,order:1})});return out}function foot(g){const out=Array.from({length:12},()=>[]);Object.keys(g).sort((a,b)=>Number(b)-Number(a)).forEach(y=>{g[y].ativos.forEach((v,i)=>{if(v&&isFinite(v))out[i].push({year:y,value:v,color:color(y)})})});return out}function renderFoot(id, values) {
  el(id).innerHTML = values.map((items, index) => {
    const totals = items.map(({ year, value, color }) => `
      <div class="ativos-line">
        <span class="ativos-dot" style="background:${color}" aria-hidden="true"></span>
        <span class="ativos-year">${year}</span>
        <span class="ativos-val">${fmtInt.format(value)}</span>
      </div>`).join("");
    return `<div class="ativos-cell">
      <div class="ativos-month">${months[index]}</div>
      ${totals || '<span class="ativos-empty" aria-hidden="true">–</span><span class="visually-hidden">Sem dados</span>'}
    </div>`;
  }).join("");
}

function renderLegend(id,g,col,pct){const years=Object.keys(g).sort((a,b)=>Number(b)-Number(a));el(id).innerHTML=years.map(y=>{const items=[{t:`${pct} ${y}`,c:color(y),m:'dot'},{t:`${col} ${y}`,c:color(y),m:'bar',fill:barFill(y),border:barBorder(y)}];return `<div class="legend-year-group">${items.map(it=>`<div class="legend-item"><span class="${it.m==='dot'?'legend-dot':'legend-bar'}" style="background:${it.m==='bar'?(it.fill||it.c):it.c};border-color:${it.m==='bar'?(it.border||it.c):it.c}"></span>${it.t}</div>`).join('')}</div>`}).join('')}function labelObsKey(chartId,ano,mesIndex){return `${chartId}|${ano}|${Number(mesIndex)+1}`}function getLabelObservation(ctx){const chartId=ctx.chart?.canvas?.id,ano=ctx.dataset?.year,mesIndex=ctx.dataIndex;if(!chartId||!ano||mesIndex===undefined)return'';return labelObservationsByProgram[active]?.[labelObsKey(chartId,ano,mesIndex)]||''}function aplicarObservacoesRotulosSnapshot(snap){const mapa={estagio:{},aprendiz:{}};snap.forEach(item=>{const data=item.data()||{},programa=data.programa||data.tipo||'estagio',chave=data.chave||`${data.chart}|${data.ano}|${Number(data.mes)}`;if(mapa[programa]&&chave&&data.texto)mapa[programa][chave]=String(data.texto)});labelObservationsByProgram=mapa;Object.values(charts).forEach(chart=>chart?.update())}function opts(){return{responsive:true,maintainAspectRatio:false,layout:{padding:{left:64,right:66,top:30,bottom:24}},plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>ctx.dataset.yAxisID==='y1'?`${ctx.dataset.label}: ${fmtPct(ctx.parsed.y)}`:`${ctx.dataset.label}: ${fmtInt.format(ctx.parsed.y||0)}`,afterLabel:ctx=>{const obs=getLabelObservation(ctx);return obs?`Obs.: ${obs}`:undefined}}},datalabels:{display:ctx=>ctx.dataset.data?.[ctx.dataIndex]!=null,formatter:(v,ctx)=>ctx.dataset.yAxisID==='y1'?fmtPct(v):fmtInt.format(v),backgroundColor:ctx=>ctx.dataset.yAxisID==='y1'?ctx.dataset.borderColor+'E6':'transparent',color:'#fff',borderRadius:6,padding:{top:3,right:5,bottom:3,left:5},font:ctx=>ctx.dataset.yAxisID==='y1'?{weight:'800',size:9}:{weight:'900',size:11},align:alignLabel,anchor:ctx=>ctx.dataset.yAxisID==='y1'?'end':'center',offset:ctx=>ctx.dataset.yAxisID==='y1'?10:0,rotation:ctx=>ctx.dataset.yAxisID==='y1'?0:-90,clip:false,clamp:true}},scales:{y:{position:'left',grace:'22%',title:{display:true,text:'Quantidade'},ticks:{callback:v=>fmtInt.format(v)}},y1:{position:'right',grace:'30%',title:{display:true,text:'Percentual'},grid:{drawOnChartArea:false},ticks:{callback:v=>fmtPct(v)}},x:{offset:true,grid:{display:false},ticks:{maxRotation:0,minRotation:0}}}}}
function render(id,metric,col,pct){if(charts[id])charts[id].destroy();const g=agg(filt(),metric),vals=foot(g);el('years'+id).innerHTML='';renderFoot('ativos'+id,vals);renderLegend('legend'+id,g,col,pct);charts[id]=new Chart(el(id),{type:'bar',data:{labels:months,datasets:datasets(g,col,pct)},options:opts(),plugins:[ChartDataLabels]});charts[id].$ativosFooter=vals}
function demandaKey(programa,ano,mes){return `${programa}_${ano}_${String(mes).padStart(2,'0')}`}function demandaCollection(){return collection(db,'desligamento_demanda_mensal')}function demandaDoc(programa,ano,mes){return doc(db,'desligamento_demanda_mensal',demandaKey(programa,ano,mes))}function preencherMesDemanda(){const s=el('demandaMes');if(!s||s.dataset.ok)return;s.innerHTML=months.map((m,i)=>`<option value="${i+1}">${m}</option>`).join('');s.value=String(new Date().getMonth()+1);el('demandaAno').value=new Date().getFullYear();s.dataset.ok='1'}function demandaDoMes(programa,ano,mes){return demandaMensal[programa]?.[`${ano}|${mes}`]||{contratacoes:null,vagas:null,renovacoes:null,vagasCanceladas:null}}function anosDisponiveisDemanda(){return[...new Set([...rows().map(r=>r.ano),...Object.keys(demandaMensal[active]||{}).map(k=>Number(k.split('|')[0]))].filter(Boolean))].sort((a,b)=>b-a)}function atualizarFiltroAnoDemanda(){const select=el('demandaAnoGrafico');if(!select)return null;const atual=select.value,anos=anosDisponiveisDemanda(),fallback=anos[0]||new Date().getFullYear();select.innerHTML=anos.length?anos.map(ano=>`<option value="${ano}">${ano}</option>`).join(''):`<option value="${fallback}">${fallback}</option>`;select.value=anos.map(String).includes(atual)?atual:String(fallback);return Number(select.value)}function aggDemanda(arr){const mp=new Map();arr.forEach(r=>{if(!r.ano||!r.mesNum)return;const k=`${r.ano}|${r.mesNum}`;if(!mp.has(k))mp.set(k,{ano:r.ano,mes:r.mesNum,ant:0,ter:0});const it=mp.get(k);it.ant+=r.ant||0;it.ter+=r.ter||0});return mp}function anoDemandaSelecionado(){const select=el('demandaAnoGrafico');return Number(select?.value||0)||atualizarFiltroAnoDemanda()||new Date().getFullYear()}function renderLegendDemanda(datasets){const legend=el('legendDemanda');if(!legend)return;legend.innerHTML=`<div class="legend-year-group">${datasets.map(ds=>`<div class="legend-item"><span class="legend-bar" style="background:${ds.backgroundColor};border-color:${ds.borderColor}"></span>${ds.label}</div>`).join('')}</div>`}function renderDemandaChart() {
  const canvas = el('graficoDesligamentosDemanda');
  if (!canvas || typeof Chart === 'undefined') return;
  atualizarFiltroAnoDemanda();
  if (charts.demanda) charts.demanda.destroy();
  const ano = anoDemandaSelecionado();
  const base = aggDemanda(filt({ ignoreAno: true }).filter(row => row.ano === ano));
  const totalDesligamentos = Array(12).fill(null);
  const contr = Array(12).fill(null);
  const vagas = Array(12).fill(null);
  const renovacoes = Array(12).fill(null);
  const vagasCanceladas = Array(12).fill(null);
  const selectedMonths = monthFilter.selected();

  for (let month = 1; month <= 12; month++) {
    if (selectedMonths.size && !selectedMonths.has(String(month))) continue;
    const index = month - 1;
    const item = base.get(`${ano}|${month}`);
    if (item) totalDesligamentos[index] = item.ant + item.ter;
    const manual = demandaDoMes(active, ano, month);
    if (manual.contratacoes != null) contr[index] = Number(manual.contratacoes || 0);
    if (manual.vagas != null) vagas[index] = Number(manual.vagas || 0);
    if (manual.renovacoes != null) renovacoes[index] = Number(manual.renovacoes);
    if (manual.vagasCanceladas != null) vagasCanceladas[index] = Number(manual.vagasCanceladas);
  }

  const datasetsDemanda = [
  [`Total desligamentos ${ano}`, totalDesligamentos, '#003B71', '#99B1C6'],
  ['Contratações Kairos', contr, '#168A4A', '#A2D0B7'],
  ['Vaga Kairos', vagas, '#005EA8', '#99BFDC'],
  ['Prorrogações Kairos', renovacoes, '#167D8D', '#A2CBD1'],
  ['Vagas Canceladas Kairos', vagasCanceladas, '#C23B3B', '#E7B1B1']
].map(([label, data, borderColor, backgroundColor]) => ({
  label,
  data,
  backgroundColor,
  borderColor,
  borderWidth: 1
}));renderLegendDemanda(datasetsDemanda);charts.demanda=new Chart(canvas,{type:'bar',data:{labels:months,datasets:datasetsDemanda},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>`${ctx.dataset.label}: ${fmtInt.format(ctx.parsed.y||0)}`}},datalabels:{display:ctx=>ctx.dataset.data?.[ctx.dataIndex]!=null,formatter:v=>fmtInt.format(v||0),backgroundColor:ctx=>ctx.dataset.borderColor,color:'#fff',borderRadius:6,padding:{top:3,right:5,bottom:3,left:5},anchor:'end',align:'top',font:{weight:'900',size:10},clip:false,clamp:true}},scales:{y:{beginAtZero:true,grace:'18%',ticks:{callback:v=>fmtInt.format(v)},title:{display:true,text:'Quantidade'}},x:{grid:{display:false}}}},plugins:[ChartDataLabels]})}
function exportarDemandaExcel(){
  const chart=charts.demanda;
  if(!chart){el('demandaStatus').textContent='Aguarde o carregamento do gráfico antes de baixar a base.';return}
  if(typeof XLSX==='undefined'){el('demandaStatus').textContent='Não foi possível carregar a biblioteca Excel. Atualize a página e tente novamente.';return}
  try{
    const ano=anoDemandaSelecionado(),programa=active==='estagio'?'Estágio':'Aprendiz';
    const cabecalho=['Programa','Ano','Mês',...chart.data.datasets.map(ds=>ds.label.replace(/ \d{4}$/,''))];
    const linhas=chart.data.labels.map((mes,i)=>[programa,ano,mes,...chart.data.datasets.map(ds=>ds.data[i]??null)]);
    const ws=XLSX.utils.aoa_to_sheet([cabecalho,...linhas]);
    ws['!cols']=[{wch:14},{wch:8},{wch:10},...chart.data.datasets.map(()=>({wch:24}))];
    ws['!autofilter']={ref:ws['!ref']};
    const filtros=[['Base do gráfico','Desligamentos x Demanda'],['Programa',programa],['Ano do gráfico',ano]];
    filtros.push(
      ['Modelo empresa', companyFilter.selectedLabels().join(', ') || 'Todos'],
      ['Mês (filtro superior)', monthFilter.selectedLabels().join(', ') || 'Todos'],
      ['Unidades', unitFilter.selectedLabels().join(', ') || 'Todas']
    );
    filtros.push(['Pesquisa geral',el('searchInput')?.value||''],['Exportado em',new Date().toLocaleString('pt-BR')],['Total desligamentos','Soma de desligamentos antecipados e por término, conforme os filtros do gráfico.'],['Valores manuais','Contratações, vagas, renovações e vagas canceladas são totais salvos por programa, ano e mês; não são subdivididos por unidade ou modelo.'],['Células vazias','Indicam ausência de valor na série do gráfico; zero representa um valor registrado como zero.']);
    const info=XLSX.utils.aoa_to_sheet(filtros);info['!cols']=[{wch:28},{wch:110}];
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,ws,'Base do gráfico');
    XLSX.utils.book_append_sheet(wb,info,'Informações');
    XLSX.writeFile(wb,`desligamentos-demanda-${active}-${ano}.xlsx`);
  }catch(err){console.error(err);el('demandaStatus').textContent='Erro ao gerar Excel. Tente novamente.'}
}
el('exportDemandaExcel')?.addEventListener('click',exportarDemandaExcel);

async function salvarDemandaMensal(){if(!usuarioPodeEscreverPortal()){bloquearEscritaPortal('Seu acesso é somente visualização. Contratações, vagas, renovações e vagas canceladas não foram salvas.');return}const ano=Number(el('demandaAno').value||0),mes=Number(el('demandaMes').value||0),contratacoes=Number(el('demandaContratacoes').value||0),vagas=Number(el('demandaVagas').value||0),renovacoes=Number(el('demandaRenovacoes').value||0),vagasCanceladas=Number(el('demandaVagasCanceladas').value||0);if(!ano||!mes){el('demandaStatus').textContent='Informe ano e mês antes de salvar.';return}if(!Number.isInteger(ano)||ano<2020||ano>2099||!Number.isInteger(mes)||mes<1||mes>12||![contratacoes,vagas,renovacoes,vagasCanceladas].every(v=>Number.isSafeInteger(v)&&v>=0)){el('demandaStatus').textContent='Informe ano e mês válidos e quantidades inteiras maiores ou iguais a zero.';return}await setDoc(demandaDoc(active,ano,mes),{programa:active,ano,mes,contratacoes,vagas,renovacoes,vagasCanceladas,atualizadoEm:serverTimestamp()},{merge:true});el('demandaAnoGrafico').value=String(ano);el('demandaStatus').textContent=`Demanda de ${months[mes-1]}/${ano} salva para ${active==='estagio'?'Estágio':'Aprendiz'}.`}
async function excluirDemandaMensal(){if(!usuarioPodeEscreverPortal()){bloquearEscritaPortal('Seu acesso é somente visualização. A demanda não foi excluída.');return}const ano=Number(el('demandaAno').value||0),mes=Number(el('demandaMes').value||0);if(!ano||!mes){el('demandaStatus').textContent='Informe ano e mês antes de excluir.';return}const label=`${months[mes-1]}/${ano}`;if(!confirm(`Excluir contratações, vagas, renovações e vagas canceladas de ${label} para ${active==='estagio'?'Estágio':'Aprendiz'}?`))return;await deleteDoc(demandaDoc(active,ano,mes));el('demandaContratacoes').value='';el('demandaVagas').value='';el('demandaRenovacoes').value='';el('demandaVagasCanceladas').value='';el('demandaStatus').textContent=`Demanda de ${label} excluída.`}
function refPeriod(base) {
  const valid = base.filter(row => row.ano && row.mesNum && row.ativos > 0);
  const hasYears = yearFilter.selected().size > 0;
  const hasMonths = monthFilter.selected().size > 0;
  if (valid.length) {
    let candidates = valid;
    if (!hasMonths) {
      const now = new Date();
      const currentYear = now.getFullYear();
      if (hasYears) {
        candidates = valid.filter(row => row.ano !== currentYear || row.mesNum <= now.getMonth() + 1);
      } else {
        const year = valid.some(row => row.ano === currentYear)
          ? currentYear
          : Math.max(...valid.map(row => row.ano));
        const cutoff = year === currentYear ? now.getMonth() + 1 : 12;
        candidates = valid.filter(row => row.ano === year && row.mesNum <= cutoff);
      }
    }

    const latest = candidates.reduce((current, row) => {
      return !current || row.ano * 12 + row.mesNum > current.ano * 12 + current.mesNum
        ? row
        : current;
    }, null);
    if (latest) {
      return {
        label: `${months[latest.mesNum - 1]}/${latest.ano}`,
        rows: candidates.filter(row => row.ano === latest.ano && row.mesNum === latest.mesNum)
      };
    }
  }
  return { label: 'Sem base', rows: [] };
}
function kpis(){const rp=refPeriod(filt()),d=rp.rows,ativos=d.reduce((s,r)=>s+(r.ativos||0),0),tot=d.reduce((s,r)=>s+(r.total||0),0);el('registros').textContent=`${fmtInt.format(data.estagio.length)} Estágio / ${fmtInt.format(data.aprendiz.length)} Aprendiz`;el('kpiAtivos').textContent=d.length?fmtInt.format(ativos):'-';el('kpiTotal').textContent=d.length?fmtInt.format(tot):'-';el('kpiPct').textContent=d.length&&ativos?fmtPct(tot/ativos):'-';el('kpiAtivosSub').textContent=d.length?`Mês referente: ${rp.label}`: 'Sem mês de referência.';el('kpiTotalSub').textContent=d.length?`Total no mês referente: ${rp.label}`:'Sem dados.';el('kpiPctSub').textContent=d.length?`Percentual total no mês referente: ${rp.label}`:'Sem dados.'}const tableCols=[
{key:'unidade',label:'Unidade',type:'text'},
{key:'modelo',label:'Modelo',type:'text'},
{key:'mes',label:'Mês',type:'text'},
{key:'ano',label:'Ano',type:'text'},
{key:'ativos',label:'Ativos',type:'int'},
{key:'ant',label:'Desl. Antecipado',type:'int'},
{key:'pctAnt',label:'% Desl. Antecipado',type:'pct'},
{key:'ter',label:'Desl. por Término',type:'int'},
{key:'pctTer',label:'% Desl. por Término',type:'pct'},
{key:'total',label:'Total Deslig.',type:'int'},
{key:'pctTotal',label:'% Total',type:'pct'}
];
let tableFilters={};
function tableRawValue(r,key){const v=r[key];return v===null||v===undefined?'':String(v)}
function tableDisplayValue(r,c){const v=r[c.key];if(c.type==='int')return v==null?'-':fmtInt.format(v||0);if(c.type==='pct')return v==null?'-':fmtPct(v);return tableRawValue(r,c.key)||'-'}
function tableFilteredRows(base){return base.filter(r=>tableCols.every(c=>{const f=tableFilters[c.key];if(!f)return true;return tableRawValue(r,c.key)===f}))}
function tableOptions(base,c){return [...new Set(base.map(r=>tableRawValue(r,c.key)).filter(v=>v!==''))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR',{numeric:true}))}
function table(){const base=filt(),arr=tableFilteredRows(base),shown=arr.slice(0,500);el('tableInfo').textContent=`${active==='estagio'?'Estágio':'Aprendiz'} — exibindo ${shown.length} de ${arr.length} registros filtrados na tabela (${base.length} registros após filtros superiores).`;const thead=el('dataTable').querySelector('thead');thead.innerHTML=`<tr>${tableCols.map(c=>`<th>${c.label}</th>`).join('')}</tr><tr class="filter-row">${tableCols.map(c=>{const opts=tableOptions(base,c),cur=tableFilters[c.key]||'';if(cur&&!opts.includes(cur))tableFilters[c.key]='';return `<th><select class="table-filter" data-col="${c.key}"><option value="">Todos</option>${opts.map(v=>`<option value="${String(v).replace(/"/g,'&quot;')}" ${cur===v?'selected':''}>${tableDisplayValue({[c.key]:v},c)}</option>`).join('')}</select></th>`}).join('')}</tr>`;el('dataTable').querySelector('tbody').innerHTML=shown.map(r=>`<tr>${tableCols.map(c=>`<td>${tableDisplayValue(r,c)}</td>`).join('')}</tr>`).join('')}
function csvEscape(v){const s=String(v??'');return /[";\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s}
function exportTableCsv(){const rows=tableFilteredRows(filt());const header=tableCols.map(c=>c.label);const lines=[header.map(csvEscape).join(';'),...rows.map(r=>tableCols.map(c=>csvEscape(tableDisplayValue(r,c))).join(';'))];const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${active}-tabela-detalhada.csv`;a.click();URL.revokeObjectURL(url)}
function update(){el('dashTitle').textContent=active==='estagio'?'Dashboard de Desligamentos - Estágio':'Dashboard de Desligamentos - Aprendiz';kpis();renderDemandaChart();defs.forEach(d=>render(d[0],d[2],d[3],d[4]));table()}function key(r){let ano=Number(get(r,['ANO','Ano']));if(!isFinite(ano)||!ano)ano=2026;return [ano,mnum(get(r,['MÊS','MES','Mês','Mes']))||'',norm(get(r,['UNIDADE','Unidade'])||''),norm(get(r,['MODELO EMPRESA','MODELO','Modelo'])||'')].join('|')}function merge(oldRows,newRows){const m=new Map();(oldRows||[]).forEach(r=>m.set(key(r),r));(newRows||[]).forEach(r=>m.set(key(r),r));return [...m.values()]}
const DB_ROOT='dashboard',CHUNK_SIZE=300;let latestMeta={estagio:null,aprendiz:null},lastVersionLoaded={estagio:null,aprendiz:null},isSaving={estagio:false,aprendiz:false},pendingMeta={estagio:null,aprendiz:null},firstServerLoadDone={estagio:false,aprendiz:false};
function setStatus(type, text) {
  const status = el('statusText');
  status.dataset.state = type;
  status.textContent = text;
}
function usuarioPodeEscreverPortal(){return window.portalAuth?.usuarioPodeEscrever?.()===true}
function bloquearEscritaPortal(mensagem='Seu acesso é somente visualização. Alterações não foram salvas.'){setStatus('warn',mensagem);return false}
function aplicarPermissaoEscritaPortal(){if(usuarioPodeEscreverPortal())return;const fileInput=el('fileInput');if(fileInput){fileInput.disabled=true;fileInput.title='Seu acesso é somente visualização.'}const salvarDemanda=el('salvarDemandaMensal');if(salvarDemanda){salvarDemanda.disabled=true;salvarDemanda.title='Seu acesso é somente visualização.'}const excluirDemanda=el('excluirDemandaMensal');if(excluirDemanda){excluirDemanda.disabled=true;excluirDemanda.title='Seu acesso é somente visualização.'}const demandaStatus=el('demandaStatus');if(demandaStatus)demandaStatus.textContent='Acesso somente visualização. Contratações, vagas, renovações e vagas canceladas não podem ser alteradas por este login.'}
function friendlyFirestoreError(err){const msg=String(err?.message||err||'');if(msg.includes('client is offline')||msg.includes('offline'))return 'Firestore respondeu como offline. Esta versão acessa o databaseId \"default\" do projeto dash-desligamento. Confirme regras publicadas e API Key liberada para o GitHub Pages. Detalhe: '+msg;if(msg.includes('Missing or insufficient permissions')||msg.includes('permission'))return 'Permissão negada no Firestore. Confira as regras do banco. Detalhe: '+msg;return msg}
function dashboardDoc(programa){return doc(db,DB_ROOT,programa==='aprendiz'?'dados_aprendiz':'dados')}
function chunksCollection(programa){return collection(db,DB_ROOT,programa==='aprendiz'?'dados_aprendiz':'dados','chunks')}
function observacoesRotulosCollection(){return collection(db,'observacoes_rotulos')}
function metaVersion(meta){const v=Number(meta?.version||0);return isFinite(v)?v:0}
function currentVersion(programa){return Math.max(metaVersion(latestMeta[programa]),Number(lastVersionLoaded[programa]||0))}
function isOlderMeta(programa,meta){return metaVersion(meta)>0&&currentVersion(programa)>0&&metaVersion(meta)<currentVersion(programa)}
function isSameLoadedMeta(programa,meta){return metaVersion(meta)>0&&metaVersion(meta)===Number(lastVersionLoaded[programa]||0)&&(raw[programa]||[]).length>0}
function shouldAcceptMeta(programa,meta,force=false){if(!meta||!meta.version||Number(meta.totalRows||0)===0)return false;if(isOlderMeta(programa,meta)){console.warn('Ignorando versão antiga do banco',programa,meta.version,'versão atual',currentVersion(programa));return false}if(!force&&isSameLoadedMeta(programa,meta))return false;return true}
function sleep(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function deleteOldChunks(programa,currentVersionValue){try{const existing=await getDocsFromServer(chunksCollection(programa));let batch=writeBatch(db),ops=0;for(const d of existing.docs){const c=d.data();if(c.version!==currentVersionValue){batch.delete(d.ref);ops++;if(ops>=450){await batch.commit();batch=writeBatch(db);ops=0}}}if(ops>0)await batch.commit()}catch(err){console.warn('Falha ao limpar chunks antigos; será tentado em outra sincronização.',err)}}
async function writeChunks(programa,rowsToSave,version){let batch=writeBatch(db),ops=0;for(let i=0;i<rowsToSave.length;i+=CHUNK_SIZE){batch.set(doc(db,DB_ROOT,programa==='aprendiz'?'dados_aprendiz':'dados','chunks',`v_${version}_chunk_${String(i/CHUNK_SIZE).padStart(4,'0')}`),{rows:rowsToSave.slice(i,i+CHUNK_SIZE),order:i/CHUNK_SIZE,version});ops++;if(ops>=450){await batch.commit();batch=writeBatch(db);ops=0}}if(ops>0)await batch.commit()}

async function verifyChunksWritten(programa,version,expectedRows){const snap=await getChunksSnapshotSafe(programa),chunks=[];snap.forEach(d=>{const c=d.data();if(Number(c.version)===Number(version))chunks.push(c)});const loaded=chunks.reduce((sum,c)=>sum+(Array.isArray(c.rows)?c.rows.length:0),0);if(Number(expectedRows||0)!==loaded)throw new Error(`Falha na gravação dos chunks (${programa}): servidor confirmou ${fmtInt.format(loaded)} de ${fmtInt.format(expectedRows||0)} registros.`);return true}
async function saveRowsToFirestore(programa,rowsToSave){if(!usuarioPodeEscreverPortal()){bloquearEscritaPortal('Seu acesso é somente visualização. A planilha não foi salva.');return}if(isSaving[programa])return;isSaving[programa]=true;const input=el('fileInput');if(input)input.disabled=true;try{setStatus('warn',`Salvando nova versão de ${programa==='estagio'?'Estágio':'Aprendiz'} no banco... Aguarde, não atualize a página.`);const version=Date.now(),updatedAtClient=new Date().toISOString();await writeChunks(programa,rowsToSave,version);await verifyChunksWritten(programa,version,rowsToSave.length);await setDoc(dashboardDoc(programa),{programa,version,totalRows:rowsToSave.length,chunkSize:CHUNK_SIZE,updatedAt:serverTimestamp(),updatedAtClient,status:'publicado'},{merge:false});latestMeta[programa]={programa,version,totalRows:rowsToSave.length,chunkSize:CHUNK_SIZE,updatedAtClient,status:'publicado'};lastVersionLoaded[programa]=version;raw[programa]=rowsToSave;normAll();updFilters();update();el('kpiAtualizacao').textContent=new Date(updatedAtClient).toLocaleString('pt-BR');setStatus('ok',`${programa==='estagio'?'Estágio':'Aprendiz'} salvo no Firestore, verificado e publicado: ${fmtInt.format(rowsToSave.length)} registros.`);deleteOldChunks(programa,version)}finally{isSaving[programa]=false;if(input)input.disabled=false;if(pendingMeta[programa]){const m=pendingMeta[programa];pendingMeta[programa]=null;if(shouldAcceptMeta(programa,m,true))loadRowsFromFirestore(programa,m,true).catch(err=>setStatus('err','Erro ao sincronizar: '+friendlyFirestoreError(err)))}}}
async function getMetaFromServerSafe(programa){const snap=await getDocFromServer(dashboardDoc(programa));return snap.exists()?snap.data():null}
async function getChunksSnapshotSafe(programa){return await getDocsFromServer(chunksCollection(programa))}
async function getCompleteChunks(programa,meta){const expected=Number(meta.totalRows||0);let lastLoaded=0;for(let attempt=1;attempt<=12;attempt++){const snap=await getChunksSnapshotSafe(programa),chunks=[];snap.forEach(d=>{const c=d.data();if(Number(c.version)===Number(meta.version))chunks.push(c)});chunks.sort((a,b)=>(a.order??0)-(b.order??0));const loaded=chunks.reduce((sum,c)=>sum+(Array.isArray(c.rows)?c.rows.length:0),0);lastLoaded=loaded;if(!expected||loaded===expected)return chunks;setStatus('warn',`Sincronizando ${programa==='estagio'?'Estágio':'Aprendiz'}... ${fmtInt.format(loaded)} de ${fmtInt.format(expected)} registros.`);await sleep(500*attempt)}throw new Error(`Base incompleta no servidor (${programa}): ${fmtInt.format(lastLoaded)} de ${fmtInt.format(expected)} registros. Tente Sincronizar novamente.`)}
async function loadRowsFromFirestore(programa,meta,force=false){if(!shouldAcceptMeta(programa,meta,force))return;if(isSaving[programa]){if(!isOlderMeta(programa,meta))pendingMeta[programa]=meta;return}setStatus('warn',`Carregando ${programa==='estagio'?'Estágio':'Aprendiz'} diretamente do servidor...`);const chunks=await getCompleteChunks(programa,meta);raw[programa]=chunks.flatMap(c=>Array.isArray(c.rows)?c.rows:[]);lastVersionLoaded[programa]=meta.version;latestMeta[programa]=meta;normAll();updFilters();update();const dt=meta.updatedAtClient?new Date(meta.updatedAtClient):null;el('kpiAtualizacao').textContent=dt?dt.toLocaleString('pt-BR'):'-';firstServerLoadDone[programa]=true;setStatus('ok',`${programa==='estagio'?'Estágio':'Aprendiz'} atualizado do servidor. ${fmtInt.format(raw[programa].length)} registros carregados.`)}
async function carregarBancoAoAbrir(){try{setStatus('warn','Abrindo página e buscando as bases atuais diretamente do servidor...');const metas=await Promise.all(['estagio','aprendiz'].map(p=>getMetaFromServerSafe(p).then(meta=>({programa:p,meta}))));let found=0;for(const item of metas){if(item.meta&&Number(item.meta.version||0)>0&&Number(item.meta.totalRows||0)>0){found++;latestMeta[item.programa]=item.meta;await loadRowsFromFirestore(item.programa,item.meta,true)}}if(!found)setStatus('warn','Banco conectado. Nenhuma base publicada ainda. Importe uma planilha Excel para gravar a primeira versão.')}catch(err){console.error(err);setStatus('err','Erro ao carregar banco ao abrir o link: '+friendlyFirestoreError(err))}}
async function sincronizarAgora(motivo='Sincronizando dados atuais do servidor...'){try{setStatus('warn',motivo);const metas=await Promise.all(['estagio','aprendiz'].map(p=>getMetaFromServerSafe(p).then(meta=>({programa:p,meta}))));let found=0;for(const item of metas){if(item.meta&&Number(item.meta.version||0)>0&&Number(item.meta.totalRows||0)>0){found++;if(isOlderMeta(item.programa,item.meta))continue;latestMeta[item.programa]=item.meta;await loadRowsFromFirestore(item.programa,item.meta,metaVersion(item.meta)>Number(lastVersionLoaded[item.programa]||0)||!firstServerLoadDone[item.programa])}}if(!found)setStatus('warn','Banco conectado. Nenhuma base publicada ainda.')}catch(err){console.error(err);setStatus('err','Erro ao sincronizar: '+friendlyFirestoreError(err))}}
function clearDashboardFilters() {
  [companyFilter, yearFilter, monthFilter, unitFilter].forEach(filter => filter.clear());
  el('searchInput').value = '';
  tableFilters = {};
}
function applyLoadedData(){clearDashboardFilters();normAll();updFilters();update();el('kpiAtualizacao').textContent=new Date().toLocaleString('pt-BR')}preencherMesDemanda();aplicarPermissaoEscritaPortal();el('demandaAnoGrafico')?.addEventListener('change',renderDemandaChart);el('salvarDemandaMensal').addEventListener('click',()=>salvarDemandaMensal().catch(err=>{console.error(err);el('demandaStatus').textContent='Erro ao salvar demanda: '+friendlyFirestoreError(err)}));el('excluirDemandaMensal')?.addEventListener('click',()=>excluirDemandaMensal().catch(err=>{console.error(err);el('demandaStatus').textContent='Erro ao excluir demanda: '+friendlyFirestoreError(err)}));document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(tab => {
  const selected = tab === b;
  tab.classList.toggle('active', selected);
  tab.setAttribute('aria-pressed', String(selected));
});active=b.dataset.program;clearDashboardFilters();updFilters();update()}));el('searchInput').addEventListener('input',update);el('resetFilters').addEventListener('click',()=>{clearDashboardFilters();update()});el('syncNow').addEventListener('click',()=>sincronizarAgora('Sincronizando dados atuais do servidor...'));el('dataTable').addEventListener('change',e=>{if(e.target.classList.contains('table-filter')){const k=e.target.dataset.col;if(e.target.value)tableFilters[k]=e.target.value;else delete tableFilters[k];table()}});el('clearTableFilters').addEventListener('click',()=>{tableFilters={};table()});el('exportCsv').addEventListener('click',exportTableCsv);el('fileInput').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!usuarioPodeEscreverPortal()){e.target.value='';bloquearEscritaPortal('Seu acesso é somente visualização. A planilha não foi importada.');return}try{setStatus('warn','Arquivo selecionado. Lendo planilha Excel...');if(typeof XLSX==='undefined')throw new Error('Biblioteca XLSX não carregou. Confira o GitHub Pages e o CDN cdn.jsdelivr.net.');const buf=await file.arrayBuffer(),wb=XLSX.read(buf,{type:'array',cellDates:true}),sn=wb.SheetNames[0],json=XLSX.utils.sheet_to_json(wb.Sheets[sn],{defval:'',raw:true});if(!json.length)throw new Error('A primeira aba da planilha está vazia.');raw[active]=json;normAll();clearDashboardFilters();updFilters();update();el('kpiAtualizacao').textContent=new Date().toLocaleString('pt-BR');setStatus('warn',`${active==='estagio'?'Estágio':'Aprendiz'} atualizado na tela: ${fmtInt.format(json.length)} registros. Salvando no Firestore...`);try{await saveRowsToFirestore(active,json);setStatus('ok',`${active==='estagio'?'Estágio':'Aprendiz'} atualizado na tela e salvo no Firestore: ${fmtInt.format(json.length)} registros.`)}catch(saveErr){console.error(saveErr);setStatus('err',`${active==='estagio'?'Estágio':'Aprendiz'} atualizado na tela, mas NÃO salvo no Firestore: ${friendlyFirestoreError(saveErr)}`)}e.target.value=''}catch(err){console.error(err);setStatus('err','Erro ao importar planilha: '+friendlyFirestoreError(err));alert('Erro ao importar planilha: '+friendlyFirestoreError(err))}});
function exportChart(id,fileName){const chart=charts[id];if(!chart)return;const src=chart.canvas,card=src.closest('.cardx'),title=card.querySelector('h2').textContent,subtitle=card.querySelector('.small-help').innerText,ativos=chart.$ativosFooter||[];const scale=src.width/(src.clientWidth||src.width)||1,pad=32*scale,tf=22*scale,sf=13*scale,ff=11*scale,legendFont=11*scale,rows=Math.max(1,...ativos.map(a=>a.length)),boxH=(20+16*rows)*scale,legendH=62*scale,chartY=80*scale+legendH;const tmp=document.createElement('canvas'),ctx=tmp.getContext('2d');tmp.width=src.width;tmp.height=chartY+src.height+70*scale+boxH;ctx.fillStyle='#fff';ctx.fillRect(0,0,tmp.width,tmp.height);ctx.fillStyle=navy;ctx.font=`900 ${tf}px Segoe UI,Arial`;ctx.fillText(title,pad,32*scale);ctx.fillStyle='#607286';ctx.font=`500 ${sf}px Segoe UI,Arial`;ctx.fillText(subtitle,pad,55*scale);
const years=[...new Set(chart.data.datasets.map(d=>String(d.year)).filter(Boolean))].sort((a,b)=>Number(b)-Number(a));let lx=pad,ly=76*scale;years.forEach(y=>{const sets=chart.data.datasets.filter(d=>String(d.year)===y).sort((a,b)=>a.type==='line'?-1:1);sets.forEach((ds,idx)=>{const isLine=ds.type==='line',label=ds.label||'',w=Math.min(250*scale,ctx.measureText(label).width+44*scale),h=22*scale;ctx.fillStyle='#F7FBFF';ctx.strokeStyle='#D8E3EF';ctx.beginPath();ctx.roundRect(lx,ly,w,h,11*scale);ctx.fill();ctx.stroke();ctx.fillStyle=isLine?ds.borderColor:(ds.backgroundColor||ds.borderColor);if(isLine){ctx.beginPath();ctx.arc(lx+12*scale,ly+11*scale,5*scale,0,Math.PI*2);ctx.fill()}else{ctx.fillRect(lx+8*scale,ly+7*scale,10*scale,10*scale)}ctx.fillStyle='#34455A';ctx.font=`800 ${legendFont}px Segoe UI,Arial`;ctx.textAlign='left';ctx.fillText(label,lx+26*scale,ly+15*scale);ly+=26*scale});lx+=270*scale;ly=76*scale});
ctx.drawImage(src,0,chartY);const gy=chartY+src.height+34*scale,cw=(tmp.width-pad*2)/12;ctx.fillStyle='#607286';ctx.font=`900 ${12*scale}px Segoe UI,Arial`;ctx.textAlign='left';ctx.fillText('TOTAL DE ATIVOS',pad,gy-12*scale);ativos.forEach((items,i)=>{if(!items.length)return;const x=pad+i*cw+2*scale,w=cw-4*scale;ctx.fillStyle='#F7FBFF';ctx.strokeStyle='#D8E3EF';ctx.beginPath();ctx.roundRect(x,gy,w,boxH,8*scale);ctx.fill();ctx.stroke();ctx.textAlign='center';ctx.fillStyle='#607286';ctx.font=`800 ${9*scale}px Segoe UI,Arial`;ctx.fillText(months[i],x+w/2,gy+11*scale);items.forEach((it,idx)=>{const yy=gy+(27+idx*15)*scale;ctx.fillStyle=it.color;ctx.beginPath();ctx.arc(x+w/2-28*scale,yy-4*scale,3.2*scale,0,Math.PI*2);ctx.fill();ctx.fillStyle='#607286';ctx.font=`800 ${8*scale}px Segoe UI,Arial`;ctx.fillText(it.year,x+w/2-12*scale,yy);ctx.fillStyle=navy;ctx.font=`900 ${ff}px Segoe UI,Arial`;ctx.fillText(fmtInt.format(it.value),x+w/2+22*scale,yy)})});const a=document.createElement('a');a.href=tmp.toDataURL('image/png',1);a.download=active+'-'+(fileName||'grafico.png');a.click()}document.querySelectorAll('.btn-chart-png').forEach(b=>b.addEventListener('click',()=>exportChart(b.dataset.chartId,b.dataset.fileName)));el('exportPng').addEventListener('click',()=>exportChart('graficoTotal','grafico-total.png'));
['estagio','aprendiz'].forEach(programa=>{onSnapshot(dashboardDoc(programa),{includeMetadataChanges:true},s=>{if(!s.exists())return;if(s.metadata.fromCache){console.log('Snapshot de cache ignorado; aguardando servidor.',programa);return}const meta=s.data();if(isOlderMeta(programa,meta)){console.warn('Snapshot antigo ignorado',programa,meta.version,'atual',currentVersion(programa));return}latestMeta[programa]=meta;const precisaForcar=(raw[programa]||[]).length===0||metaVersion(meta)>Number(lastVersionLoaded[programa]||0);loadRowsFromFirestore(programa,meta,precisaForcar).catch(err=>{console.error(err);setStatus('err','Erro ao carregar dados do banco: '+friendlyFirestoreError(err))})},err=>{console.error(err);setStatus('err','Erro de conexão com banco: '+friendlyFirestoreError(err))})});
onSnapshot(demandaCollection(),snap=>{const mapa={estagio:{},aprendiz:{}};snap.forEach(item=>{const d=item.data()||{},programa=d.programa||'estagio',ano=Number(d.ano),mes=Number(d.mes);if(mapa[programa]&&ano&&mes)mapa[programa][`${ano}|${mes}`]={contratacoes:Number(d.contratacoes||0),vagas:Number(d.vagas||0),renovacoes:d.renovacoes==null?null:Number(d.renovacoes),vagasCanceladas:d.vagasCanceladas==null?null:Number(d.vagasCanceladas)}});demandaMensal=mapa;renderDemandaChart()},err=>{console.error(err);setStatus('warn','Não foi possível carregar contratações, vagas, renovações e vagas canceladas: '+friendlyFirestoreError(err))});
onSnapshot(observacoesRotulosCollection(),aplicarObservacoesRotulosSnapshot,err=>{console.error(err);setStatus('warn','Não foi possível carregar observações compartilhadas dos rótulos: '+friendlyFirestoreError(err))});
window.addEventListener('pageshow',e=>{if(e.persisted)setTimeout(()=>sincronizarAgora('Atualizando dados ao retornar para a página...'),250)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>sincronizarAgora('Atualizando dados da página...'),250)});
window.addEventListener('focus',()=>setTimeout(()=>sincronizarAgora('Atualizando dados do servidor...'),250));
window.addEventListener('online',()=>sincronizarAgora('Conexão restaurada. Atualizando dados...'));
setInterval(()=>{if(!document.hidden)sincronizarAgora('Verificação automática do banco...')},60000);
normAll();updFilters();update();carregarBancoAoAbrir();
