export const programas = {
  estagio: { nome: "Estágio", categorias: ["Privado", "Público", "Economia Mista"] },
  aprendiz: { nome: "Aprendiz", categorias: ["Capacitador", "Empregador"] }
};

export const unidades = [
  "Barra Mansa", "Campos", "Duque de Caxias", "Macaé", "Niterói", "Nova Friburgo",
  "Nova Iguaçu", "Petrópolis", "Resende", "Rio de Janeiro", "Teresópolis", "Três Rios",
  "Virtual Santa Catarina", "Virtual Rio Grande do Sul", "Virtual Pernambuco",
  "Virtual Paraná", "Virtual Minas Gerais", "Virtual Espírito Santo", "Unidades Virtuais",
  "Personalizado Digital", "Coordenadoria CIEE Digital", "CIEE Digital Nacional"
];

function normalizar(valor) {
  return String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
}

const aliases = new Map([
  ...unidades.map(nome => [normalizar(nome), nome]),
  ["ciee - personalizado digital nacional", "Personalizado Digital"],
  ["personalizado digital nacional", "Personalizado Digital"],
  ["virtual sc", "Virtual Santa Catarina"], ["virtual rs", "Virtual Rio Grande do Sul"],
  ["virtual pe", "Virtual Pernambuco"], ["virtual pr", "Virtual Paraná"],
  ["virtual mg", "Virtual Minas Gerais"], ["virtual es", "Virtual Espírito Santo"]
]);

export function nomeUnidade(valor) {
  const nome = normalizar(valor);
  return aliases.get(nome) || aliases.get(nome.split(/\s+-\s+/)[0]);
}

const totalNome = "ciee rio de janeiro";
const campos = ["anterior", "atual", "variacao", "percentual", "meta", "faltam", "porDia", "vagas", "novasVagas"];
const numeroTexto = "[+\\-−]?(?:\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,\\d+)?%?";
const numeroValido = new RegExp(`^${numeroTexto}$`);
const linhaNumerica = new RegExp(`^(.*?)\\s+(${numeroTexto})\\s+(${numeroTexto})\\s+(${numeroTexto})\\s+(${numeroTexto.replace("%?", "%")})(?:\\s+(.*))?$`);

function converterData(valor) {
  const [dia, mes, ano] = valor.split("/");
  const iso = `${ano}-${mes}-${dia}`;
  const data = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== iso) {
    throw new Error("O relatório contém uma data inválida.");
  }
  return iso;
}

function lerLinha(linha) {
  const tabulada = linha.includes("\t");
  let [nome, ...valores] = linha.trimStart().split(tabulada ? "\t" : / {2,}/);
  if (valores.length < 4 && !tabulada) {
    const encontrada = linha.trim().match(linhaNumerica);
    if (!encontrada) return null;
    const [, rotulo, anterior, atual, variacao, percentual, resto] = encontrada;
    nome = rotulo;
    valores = [anterior, atual, variacao, percentual, ...(resto?.trim().split(/\s+/) || [])];
  }
  if (valores.length < 4) return null;
  if (!tabulada && valores.length === 6) valores.splice(4, 0, "", "", "");
  if (valores.length > campos.length) return null;

  const dados = {};
  for (const [indice, campo] of campos.entries()) {
    const valor = valores[indice]?.trim();
    if (!valor || /^[-–—]$/.test(valor)) continue;
    if (!numeroValido.test(valor) || valor.endsWith("%") !== (campo === "percentual")) return null;
    const numero = Number(valor.replace("−", "-").replace(/[.%]/g, "").replace(",", "."));
    if (campo !== "percentual" && !Number.isSafeInteger(numero)) return null;
    dados[campo] = campo === "faltam" ? -numero : numero;
  }
  if (![dados.anterior, dados.atual, dados.variacao].every(Number.isSafeInteger)) return null;
  return { nome: nome.trim(), dados };
}

function validarSaldo(dados, rotulo) {
  if (dados.atual < 0 || dados.anterior < 0 || dados.atual - dados.anterior !== dados.variacao) {
    throw new Error(`Os saldos e a variação de ${rotulo} divergem no e-mail.`);
  }
}

function calcularSaldo(dados, anterior, atual) {
  const variacao = atual - anterior;
  return {
    ...dados, anterior, atual, variacao,
    percentual: anterior === 0 ? (atual === 0 ? 0 : null) : Number((100 * variacao / anterior).toFixed(2))
  };
}

function consolidarUnidades(bloco, nomePrograma, diasProdutivos) {
  const soma = { anterior: 0, atual: 0 };
  if (!bloco.digital.size) {
    throw new Error(`O detalhamento Digital de ${nomePrograma} está ausente. Copie as tabelas completas do e-mail.`);
  }

  if (nomePrograma === "Aprendiz" && bloco.unidades.size !== bloco.digital.size) {
    throw new Error("Há unidades de Aprendiz sem a linha Digital no bloco Total.");
  }
  for (const [unidade, digital] of bloco.digital) {
    const dados = bloco.unidades.get(unidade);
    validarSaldo(digital, `Digital de ${unidade}`);
    if (digital.anterior > dados.anterior || digital.atual > dados.atual) {
      throw new Error(`O Digital de ${unidade} supera o saldo da unidade.`);
    }
    soma.anterior += digital.anterior;
    soma.atual += digital.atual;
    const ajustada = calcularSaldo(dados, dados.anterior - digital.anterior, dados.atual - digital.atual);
    if (digital.atual && ajustada.meta !== undefined) {
      ajustada.faltam = ajustada.meta - ajustada.atual;
      ajustada.porDia = diasProdutivos ? Math.round(Math.max(0, ajustada.faltam) / diasProdutivos) : null;
    }
    bloco.unidades.set(unidade, ajustada);
  }

  if (nomePrograma === "Estágio") {
    const [regionais, capital] = ["regionais (digital)", "capital + unidades virtuais (digital)"]
      .map(nome => bloco.subtotais.get(nome));
    if (!regionais || !capital || ["anterior", "atual"].some(campo => regionais[campo] + capital[campo] !== soma[campo])) {
      throw new Error("A soma do Digital de Estágio diverge dos subtotais do e-mail.");
    }
  }

  bloco.unidades.set("CIEE Digital Nacional", calcularSaldo({}, soma.anterior, soma.atual));
  return unidades.filter(nome => bloco.unidades.has(nome))
    .map(unidade => ({ unidade, ...bloco.unidades.get(unidade) }));
}

export function lerEmailResultados(texto) {
  const limpo = texto.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
  const datas = limpo.match(/resultados\s+do\s+dia\s+(\d{2}\/\d{2}\/\d{4})[\s\S]{0,150}?comparad[oa]\s+com\s+(\d{2}\/\d{2}\/\d{4})/i);
  if (!datas) throw new Error('Copie o relatório completo, incluindo “Resultados do dia” e a data de comparação.');
  const dataReferencia = converterData(datas[1]);
  const dataComparacao = converterData(datas[2]);
  if (dataComparacao >= dataReferencia) throw new Error("A data de comparação deve vir antes da referência.");

  const blocos = Object.fromEntries(Object.keys(programas).map(id => [id, {
    categorias: new Map(), unidades: new Map(), digital: new Map(), subtotais: new Map()
  }]));
  let programa;
  let secao;
  let unidade;
  const categorias = Object.values(programas).flatMap(item => item.categorias);
  for (const linha of limpo.slice(datas.index + datas[0].length).split(/[\n\f]/)) {
    const titulo = normalizar(linha);
    const cabecalho = titulo.match(/^(estagio|aprendiz)(?: (total|privado|publico|economia mista|capacitador|empregador))?$/);
    if (cabecalho) {
      [, programa, secao] = cabecalho;
      unidade = undefined;
      continue;
    }
    if (!programa) continue;
    if (["total", ...categorias.map(normalizar)].includes(titulo)) {
      secao = titulo;
      unidade = undefined;
      continue;
    }
    if (!secao) continue;
    const registro = lerLinha(linha);
    if (!registro) continue;
    const { nome, dados } = registro;
    const chave = normalizar(nome);
    const bloco = blocos[programa];
    if (chave === totalNome) {
      validarSaldo(dados, `${programas[programa].nome} / ${secao}`);
      if (secao === "total") bloco.total = { nome: "Total", ...dados };
      else bloco.categorias.set(secao, dados);
      unidade = undefined;
      continue;
    }
    if (secao !== "total") continue;
    if (chave === "digital" && unidade) {
      bloco.digital.set(unidade, dados);
      continue;
    }
    if (["kairos", "associacoes"].includes(chave)) continue;
    unidade = nomeUnidade(nome);
    if (unidade) {
      validarSaldo(dados, unidade);
      bloco.unidades.set(unidade, dados);
    } else if (chave.endsWith("(digital)")) {
      bloco.subtotais.set(chave, dados);
    }
  }

  const diasProdutivos = Number(limpo.match(/(\d+)\s+s[aã]o\s+dias\s+[úu]teis\s+produtivos/i)?.[1]);
  const dadosProgramas = {};
  for (const [id, definicao] of Object.entries(programas)) {
    const bloco = blocos[id];
    const subdivisoes = definicao.categorias.map(nome => ({ nome, ...bloco.categorias.get(normalizar(nome)) }));
    if (!bloco.total || subdivisoes.some(item => item.atual === undefined)) {
      throw new Error(`O relatório de ${definicao.nome} está incompleto. Copie o e-mail até o fim das tabelas.`);
    }
    for (const campo of ["anterior", "atual", "meta", "vagas", "novasVagas"]) {
      if (!subdivisoes.every(item => item[campo] !== undefined)
        || subdivisoes.reduce((soma, item) => soma + item[campo], 0) !== bloco.total[campo]) {
        throw new Error(`O campo ${campo} de ${definicao.nome} diverge da soma das categorias.`);
      }
    }
    const unidadesImportadas = consolidarUnidades(bloco, definicao.nome, diasProdutivos);
    for (const campo of ["anterior", "atual"]) {
      if (unidadesImportadas.reduce((soma, item) => soma + item[campo], 0) !== bloco.total[campo]) {
        throw new Error(`As unidades de ${definicao.nome} divergem do total do e-mail.`);
      }
    }
    dadosProgramas[id] = { total: bloco.total, categorias: subdivisoes, unidades: unidadesImportadas };
  }
  return { dataReferencia, dataComparacao, programas: dadosProgramas };
}

export function textoEmailHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const quebras = new Set(["P", "DIV", "SECTION", "ARTICLE", "LI", "BR", "H1", "H2", "H3", "H4"]);
  function extrair(no) {
    if (no.nodeType === 3) return no.textContent;
    if (["STYLE", "SCRIPT", "HEAD", "TEMPLATE", "NOSCRIPT"].includes(no.nodeName)) return "";
    if (no.nodeName === "TR") {
      const celulas = Array.from(no.cells);
      if (!celulas.some(celula => celula.querySelector("table"))) {
        return "\n" + celulas.map(celula => extrair(celula).replace(/\s+/g, " ").trim()).join("\t") + "\n";
      }
    }
    const conteudo = Array.from(no.childNodes, extrair).join("");
    return quebras.has(no.nodeName) ? `\n${conteudo}\n` : conteudo;
  }
  return extrair(template.content);
}
