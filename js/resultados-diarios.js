import { lerEmailResultados, nomeUnidade, programas, textoEmailHtml, unidades } from "./importar-resultados-diarios.js";

const el = id => document.getElementById(id);
const nf = new Intl.NumberFormat("pt-BR");
const pct = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
let salvos = [];
let previa = null;
let ocupado = false;
let versaoEmail = 0;

const campos = {
  anterior: "saldo anterior", atual: "saldo atual", variacao: "variação", percentual: "percentual",
  meta: "meta", faltam: "faltam", porDia: "produção por dia", vagas: "vagas em aberto",
  novasVagas: "vagas do dia"
};

function fmt(valor, formato = nf) {
  return valor === "" || valor === null || valor === undefined ? "—" : formato.format(valor);
}

function dataIso(valor) {
  return valor?.toDate ? valor.toDate().toISOString().slice(0, 10) : String(valor ?? "").slice(0, 10);
}

function fmtData(valor) {
  const data = new Date(`${dataIso(valor)}T00:00:00Z`);
  return Number.isNaN(data.getTime()) ? "—" : dateFmt.format(data);
}

function fmtPct(valor) {
  return valor == null ? "—" : `${fmt(valor, pct)}%`;
}

function seguro(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}

function renderizar() {
  const relatorio = previa?.dados || salvos.find(item => item.ref.id === el("rdReport").value)?.dados;
  const programa = relatorio?.programas?.[el("rdProgram").value];
  el("rdReference").textContent = fmtData(relatorio?.dataReferencia);
  el("rdComparison").textContent = fmtData(relatorio?.dataComparacao);
  el("rdSource").textContent = previa ? "Prévia do e-mail" : relatorio ? "Relatório salvo" : "Nenhum relatório";
  el("rdSource").classList.toggle("live", Boolean(relatorio && !previa));
  if (!programa) {
    el("rdKpis").replaceChildren();
    el("rdCategories").replaceChildren();
    el("rdTable").innerHTML = '<p class="rd-empty">Nenhum resultado disponível para este programa.</p>';
    return;
  }

  const total = programa.total || {};
  el("rdKpis").innerHTML = [
    ["Contratos ativos", fmt(total.atual), `Variação de ${fmt(total.variacao)} (${fmtPct(total.percentual)})`],
    ["Meta", fmt(total.meta), total.meta ? `${fmtPct(total.atual / total.meta * 100)} atingidos` : ""],
    ["Faltam", fmt(total.faltam), `Produção por dia produtivo: ${fmt(total.porDia)}`],
    ["Vagas", fmt(total.vagas), `Vagas do dia: ${fmt(total.novasVagas)}`]
  ].map(([rotulo, valor, detalhe]) => `<article class="rd-kpi"><span>${rotulo}</span><strong>${valor}</strong><small>${detalhe}</small></article>`).join("");

  el("rdCategories").innerHTML = (programa.categorias || []).map(item =>
    `<article class="rd-category"><span>${seguro(item.nome)}</span><strong>${fmt(item.atual)}</strong><small>Meta ${fmt(item.meta)} · Faltam ${fmt(item.faltam)}</small></article>`
  ).join("");

  const porUnidade = new Map((programa.unidades || []).map(item => [nomeUnidade(item.unidade), item]));
  const busca = el("rdSearch").value.trim().toLocaleLowerCase("pt-BR");
  const resultado = unidades.filter(nome => nome.toLocaleLowerCase("pt-BR").includes(busca));
  if (!resultado.length) {
    el("rdTable").innerHTML = '<p class="rd-empty">Nenhuma unidade corresponde à pesquisa.</p>';
    return;
  }
  const cabecalhos = ["Unidade", "Anterior", "Atual", "Variação", "%", "Meta", "Faltam", "Por dia", "Vagas em aberto", "Vagas do dia"];
  const linhas = resultado.map(nome => {
    const item = porUnidade.get(nome) || {};
    return `<tr><th scope="row">${nome}</th>${Object.keys(campos).map(campo =>
      `<td>${campo === "percentual" ? fmtPct(item[campo]) : fmt(item[campo])}</td>`
    ).join("")}</tr>`;
  });
  el("rdTable").innerHTML = `<div class="rd-table-wrap"><table class="rd-table"><thead><tr>${cabecalhos.map(titulo =>
    `<th scope="col">${titulo}</th>`
  ).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>`;
}

async function atualizarSalvos(selecionado) {
  const { db, firestore } = await window.portalAuth.obterFirestoreAutenticado();
  const snapshot = await firestore.getDocsFromServer(firestore.collection(db, "resultados_diarios"));
  salvos = snapshot.docs.map(item => ({ ref: item.ref, dados: item.data() }))
    .filter(item => item.dados.dataReferencia && item.dados.programas)
    .sort((a, b) => dataIso(b.dados.dataReferencia).localeCompare(dataIso(a.dados.dataReferencia)));
  el("rdReport").replaceChildren(...salvos.map(item =>
    new Option(fmtData(item.dados.dataReferencia), item.ref.id)
  ));
  if (!salvos.length) el("rdReport").append(new Option("Nenhum relatório", ""));
  if (salvos.some(item => item.ref.id === selecionado)) el("rdReport").value = selecionado;
  renderizar();
}

function prepararAtualizacao(anterior = {}, dados) {
  const divergencias = [];
  let alterado = !anterior.dataReferencia;

  function mesclar(base, novos, rotulo) {
    for (const [campo, valor] of Object.entries(novos)) {
      const salvo = base?.[campo];
      if (campo === "nome" || campo === "unidade" || salvo === valor) continue;
      if (campo.includes("data") && dataIso(salvo) === valor) continue;
      alterado = true;
      if (salvo !== "" && salvo !== null && salvo !== undefined && salvo !== valor) {
        const formatar = campo === "percentual" ? fmtPct : campo.includes("data") ? fmtData : fmt;
        divergencias.push(`${rotulo}${campos[campo] || "data de comparação"}: ${formatar(salvo)} → ${formatar(valor)}`);
      }
    }
    return { ...base, ...novos };
  }

  function mesclarLista(atuais, novos, campo, rotulo, resolverNome) {
    const lista = Array.isArray(atuais) ? [...atuais] : [];
    for (const item of novos) {
      const indice = lista.findIndex(base => resolverNome(base[campo]) === item[campo]);
      const combinado = mesclar(lista[indice], item, `${rotulo} / ${item[campo]} / `);
      if (indice < 0) lista.push(combinado);
      else lista[indice] = combinado;
    }
    return lista;
  }

  const { dataComparacao, dataReferencia } = dados;
  const valores = mesclar(anterior, { dataComparacao }, "");
  const novosProgramas = { ...anterior.programas };
  for (const [id, programa] of Object.entries(dados.programas)) {
    const salvo = anterior.programas?.[id];
    const rotulo = programas[id].nome;
    novosProgramas[id] = {
      ...salvo,
      total: mesclar(salvo?.total, programa.total, `${rotulo} / Total / `),
      categorias: mesclarLista(salvo?.categorias, programa.categorias, "nome", rotulo, nome => nome),
      unidades: mesclarLista(salvo?.unidades, programa.unidades, "unidade", rotulo, nomeUnidade)
    };
  }
  return { dados: { ...valores, dataReferencia, programas: novosProgramas }, divergencias, alterado };
}

function limparPrevia() {
  previa = null;
  el("rdSave").hidden = true;
  el("rdChanges").hidden = true;
  el("rdReplace").checked = false;
  renderizar();
}

function exibirPrevia(dados, existente, ref) {
  const atualizacao = prepararAtualizacao(existente, dados);
  previa = { ref, importado: dados, ...atualizacao };
  el("rdReplace").checked = false;
  el("rdChangesList").replaceChildren(...atualizacao.divergencias.map(texto => {
    const item = document.createElement("li");
    item.textContent = texto;
    return item;
  }));
  el("rdChanges").hidden = !atualizacao.divergencias.length;
  el("rdSave").hidden = !atualizacao.alterado;
  el("rdImportStatus").textContent = atualizacao.alterado
    ? `Prévia de ${fmtData(dados.dataReferencia)} · Estágio: ${fmt(dados.programas.estagio.total.atual)} · Aprendiz: ${fmt(dados.programas.aprendiz.total.atual)}. Confira os detalhes abaixo.`
    : "Este relatório já está na base com os mesmos valores.";
  renderizar();
}

function statusOcupado(valor) {
  ocupado = valor;
  el("rdPreview").disabled = valor;
  el("rdSave").disabled = valor || Boolean(previa?.divergencias.length && !el("rdReplace").checked);
}

function mensagemErro(erro) {
  if (erro.code === "permission-denied") return "Sua sessão não tem permissão para esta operação no portal.";
  if (erro.code) return "Não foi possível acessar a base. Confira a conexão e tente novamente.";
  return erro.message;
}

async function conferir(event) {
  event.preventDefault();
  if (ocupado) return;
  limparPrevia();
  statusOcupado(true);
  const versao = versaoEmail;
  el("rdImportStatus").textContent = "Conferindo o relatório e os dados salvos…";
  try {
    const dados = lerEmailResultados(el("rdEmail").value);
    const { db, firestore } = await window.portalAuth.obterFirestoreAutenticado();
    await atualizarSalvos(el("rdReport").value);
    if (versao !== versaoEmail) return;
    const encontrados = salvos.filter(item => dataIso(item.dados.dataReferencia) === dados.dataReferencia);
    if (encontrados.length > 1) throw new Error("Já existem vários relatórios para essa data. A importação foi bloqueada.");
    const ref = encontrados[0]?.ref || firestore.doc(db, "resultados_diarios", dados.dataReferencia);
    const snapshot = await firestore.getDocFromServer(ref);
    if (versao !== versaoEmail) return;
    const existente = snapshot.data();
    if (existente?.dataReferencia && dataIso(existente.dataReferencia) !== dados.dataReferencia) {
      throw new Error("O registro dessa data possui uma referência diferente. Revise a base antes de importar.");
    }
    exibirPrevia(dados, existente, ref);
  } catch (erro) {
    if (versao === versaoEmail) el("rdImportStatus").textContent = mensagemErro(erro);
  } finally {
    statusOcupado(false);
  }
}

async function salvar() {
  if (ocupado || !previa?.alterado || !window.portalAuth.usuarioPodeEscrever()) return;
  const confirmada = previa;
  const confirmaAlteracoes = el("rdReplace").checked;
  if (confirmada.divergencias.length && !confirmaAlteracoes) return;
  statusOcupado(true);
  el("rdEmail").disabled = true;
  el("rdReplace").disabled = true;
  let gravado = false;
  try {
    const { db, firestore } = await window.portalAuth.obterFirestoreAutenticado();
    const resultado = await firestore.runTransaction(db, async transacao => {
      const snapshot = await transacao.get(confirmada.ref);
      const atual = snapshot.data();
      const nova = prepararAtualizacao(atual, confirmada.importado);
      if ((atual?.dataReferencia && dataIso(atual.dataReferencia) !== confirmada.importado.dataReferencia)
        || JSON.stringify(nova.divergencias) !== JSON.stringify(confirmada.divergencias)) {
        throw new Error("A base foi alterada durante a conferência. Confira os dados novamente antes de salvar.");
      }
      if (nova.alterado) transacao.set(confirmada.ref, nova.dados);
      return nova;
    });
    gravado = true;
    el("rdEmail").value = "";
    limparPrevia();
    await atualizarSalvos(confirmada.ref.id);
    el("rdImportStatus").textContent = resultado.alterado ? "Relatório importado com sucesso." : "Este relatório já estava salvo.";
  } catch (erro) {
    limparPrevia();
    el("rdImportStatus").textContent = gravado
      ? "A gravação foi confirmada. Recarregue a página para atualizar a visualização."
      : mensagemErro(erro);
  } finally {
    el("rdEmail").disabled = false;
    el("rdReplace").disabled = false;
    statusOcupado(false);
  }
}

if (window.portalAuth?.obterSessao() && !window.portalAcessoBloqueado) {
  for (const [id, evento] of [["rdProgram", "change"], ["rdSearch", "input"]]) {
    el(id).addEventListener(evento, renderizar);
  }
  el("rdReport").addEventListener("change", () => {
    versaoEmail += 1;
    limparPrevia();
    el("rdImportStatus").textContent = "";
  });
  if (window.portalAuth.usuarioPodeEscrever()) {
    el("rdImport").hidden = false;
    el("rdImportForm").addEventListener("submit", conferir);
    el("rdSave").addEventListener("click", salvar);
    el("rdReplace").addEventListener("change", () => statusOcupado(ocupado));
    el("rdEmail").addEventListener("input", () => {
      versaoEmail += 1;
      limparPrevia();
      el("rdImportStatus").textContent = "";
    });
    el("rdEmail").addEventListener("paste", evento => {
      const html = evento.clipboardData?.getData("text/html");
      if (!html || !/<table[\s>]/i.test(html)) return;
      evento.preventDefault();
      const campo = el("rdEmail");
      campo.setRangeText(textoEmailHtml(html), campo.selectionStart, campo.selectionEnd, "end");
      campo.dispatchEvent(new Event("input"));
    });
  }
  atualizarSalvos().catch(erro => {
    el("rdSource").textContent = "Base indisponível";
    el("rdError").textContent = mensagemErro(erro);
    el("rdError").hidden = false;
  });
}
