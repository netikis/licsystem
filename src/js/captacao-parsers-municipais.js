/* LICSYSTEM — parsers / municipais (Godoy · Ivaí · Cambé · Itapejara · SJP · TR/UNID · Céu Azul · Piraquara · Sarandi · Tomazina · Marquinho · Terra Roxa · Ibaiti · Cornélio · Pato Branco · Clevelândia · Conselheiro Mairinck · Xambrê · Santa Izabel · Palotina) */
(function (LICSYSTEM) {
  "use strict";
  var ctx = LICSYSTEM._ctx || (LICSYSTEM._ctx = {});
  var utils = LICSYSTEM.utils;
  var bag = LICSYSTEM.captacaoParsers || (LICSYSTEM.captacaoParsers = {});

  bag.installMunicipais = function (deps) {
    var limparPagina = deps.limparPagina;
    var utils = deps.utils;
    var EDITAL_UNDS = deps.EDITAL_UNDS;

    function packMunicipioRow(lote, qtd, und, produto, vu, vt) {
      und = String(und || "UN").toUpperCase().replace(/\.$/, "");
      if (und === "PR" || und === "PAR") und = "PAR";
      if (und === "UNID" || und === "UND" || und === "UNI" || und === "UNIDADE") und = "UN";
      if (und === "BR" || und === "BARRA" || und === "BARRAS") und = "BARRA";
      if (und === "GALAO" || und === "GALÃO" || und === "GALOES" || und === "GALÕES") und = "GALÃO";
      if (und === "HORAS" || und === "HORA" || und === "HRS" || und === "HR") und = "HORA";
      if (/^SERVI[CÇ]OS?$/i.test(und)) und = "SERVIÇO";
      if (und === "ROLO" || und === "ROLOS") und = "ROLO";
      if (und === "PACOTE" || und === "PACOTES") und = "PACOTE";
      if (und === "CONJ" || und === "CJ" || und === "CONJUNTO" || und === "CONJUNTOS") und = "CJ";
      if (und === "ROL" || und === "ROLOS") und = "ROLO";
      if (und === "METROS" || und === "MT" || und === "MTS") und = "METRO";
      if (und === "DIA" || und === "DIAS") und = "DIA";
      if (/^PE[CÇ]AS?$/i.test(und)) und = "PEÇA";
      if (und === "PCS" || und === "PC" || und === "PÇ" || und === "P€" || und === "PECA") und = "PEÇA";
      produto = String(produto || "").replace(/\s+/g, " ").trim();
      qtd = Number(qtd) || 0;
      vu = Number(vu) || 0;
      vt = Number(vt) || (vu && qtd ? vu * qtd : 0);
      var packed = {
        lote: String(lote),
        qtd: qtd,
        und: und,
        produto: produto,
        editalVunit: vu,
        editalTotal: vt,
        line: ""
      };
      packed.line =
        packed.lote +
        " " +
        (Math.round(qtd * 1000) / 1000).toLocaleString("pt-BR", {
          minimumFractionDigits: 3,
          maximumFractionDigits: 3
        }) +
        " " +
        packed.und +
        " " +
        packed.produto;
      if (packed.editalVunit > 0) {
        packed.line +=
          " " +
          packed.editalVunit.toLocaleString("pt-BR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4
          });
        if (packed.editalTotal > 0) {
          packed.line +=
            " " +
            packed.editalTotal.toLocaleString("pt-BR", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2
            });
        }
      }
      return packed;
    }

    function splitGodoyMoreiraBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var head = t.search(/LOTE\s+ORDEM\s+C[OÓ]D\.?\s*ITEM\s+DESCRICAO/i);
      if (head < 0) return [];
      var region = t.slice(head);
      var end = region.search(
        /Valor Total estimado:|FORMUL[AÁ]RIO PROPOSTA|3\.\s*DESCRI[CÇ][AÃ]O DA SOLU[CÇ]/i
      );
      if (end > 80) region = region.slice(0, end);
      region = region
        .replace(/Assinado por[\s\S]{0,500}?informe o c[oó]digo[^\n]*/gi, "\n")
        .replace(
          /Prefeitura Municipal de Godoy Moreira[\s\S]{0,320}?Godoy Moreira\s*[–-]\s*Pr/gi,
          "\n"
        );
      var flat = region.replace(/\s+/g, " ").trim();
      var parts = flat.split(/(?=\b\d{1,2}\s+1\s+\d{4,6}\s+)/);
      var undRe = "(UNID\\.?|UND\\.?|UN|PR|PAR|CONJ|CJ)";
      var money = "(\\d{1,3}(?:\\.\\d{3})*,\\d{2}|\\d+,\\d{2})";
      var reRow = new RegExp(
        "^(\\d{1,2})\\s+1\\s+(\\d{4,6})\\s+(.+?)\\s+" +
          undRe +
          "\\s+(\\d{1,4})\\s+" +
          money +
          "\\s+" +
          money,
        "i"
      );
      var out = [];
      for (var i = 0; i < parts.length; i++) {
        var chunk = parts[i].trim();
        var m = reRow.exec(chunk);
        if (!m) continue;
        var packed = packMunicipioRow(
          m[1],
          utils.parseBrNum(m[5]),
          m[4],
          String(m[3] || "").replace(/[;,]\s*$/, ""),
          utils.parseBrNum(m[6]),
          utils.parseBrNum(m[7])
        );
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    function repairIvaiMoney(s) {
      s = String(s || "");
      s = s.replace(/(\d{1,3}\.\d)\s+(\d{2},\d{2})\b/g, "$1$2");
      s = s.replace(/(\d{2,3})\s+(0,\d{2})\b/g, function (_, a, b) {
        return a + "0," + b.slice(2);
      });
      s = s.replace(/(^|[^\d])(\d)\s+(\d,\d{2})\b/g, "$1$2$3");
      return s;
    }

    function splitSaoJoaoIvaiBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var head = t.search(/Lote\/\s*Especifica[cç][aã]o/i);
      if (head < 0) return [];
      var region = t.slice(head);
      var end = region.search(/FORMUL[AÁ]RIO PROPOSTA/i);
      if (end > 80) region = region.slice(0, end);
      var lines = region.split("\n").filter(function (ln) {
        var s = ln.trim();
        if (!s) return false;
        if (/^(?:[A-ZÁÉÍÓÚÃÕÇ]\s){6,}/.test(s)) return false;
        if (/AV\.\s*CURITIBA/i.test(s)) return false;
        if (/saojoaodoivai\.pr\.gov\.br/i.test(s)) return false;
        if (/^C C N N P P J J/i.test(s)) return false;
        return true;
      });
      var flat = repairIvaiMoney(lines.join(" ")).replace(/\s+/g, " ").trim();
      var undRe = "(UN|PAR|CONJ|CJ|ROLO|ROL)";
      var money = "(\\d{1,3}(?:\\.\\d{3})*,\\d{2}|\\d+,\\d{2})";
      var reTail = new RegExp(
        "^(\\d{1,2})\\s+(.{6,500}?)\\s+" +
          undRe +
          "\\s+(\\d{1,4})\\s+" +
          money +
          "\\s+" +
          money,
        "i"
      );
      var out = [];
      var from = 0;
      for (var n = 1; n <= 80; n++) {
        var searchFrom = from;
        var reN = new RegExp("(?:^|\\s)(" + n + ")\\s+(?=[^\\d\\s])");
        while (searchFrom < flat.length) {
          var slice = flat.slice(searchFrom);
          var mN = reN.exec(slice);
          if (!mN) break;
          var skip = mN[0].charAt(0) === " " ? 1 : 0;
          var abs = searchFrom + mN.index + skip;
          var chunk = flat.slice(abs, abs + 900);
          var m = reTail.exec(chunk);
          searchFrom = abs + Math.max(mN[0].length, 1);
          if (!m) continue;
          var qtd = utils.parseBrNum(m[4]);
          var vu = utils.parseBrNum(m[5]);
          var vt = utils.parseBrNum(m[6]);
          if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) continue;
          var rel = Math.abs(qtd * vu - vt) / Math.max(vt, 1);
          if (rel > 0.08) continue;
          var desc = String(m[2] || "")
            .replace(/\s+/g, " ")
            .replace(/^(Item\s+M[aá]x\.?Unit\.?\s+M[aá]x\.?Total\s*)/i, "")
            .trim();
          if (desc.length < 6) continue;
          if (desc.length > 180) desc = desc.slice(0, 180).replace(/\s+\S*$/, "");
          var packed = packMunicipioRow(n, qtd, m[3], desc, vu, vt);
          if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
          from = abs + m[0].length;
          break;
        }
      }
      return out;
    }

    function repairMunicipalMoney(s) {
      return String(s || "")
        // 38,5 0 → 38,50 | 1.890 ,00 → 1.890,00
        .replace(/(\d{1,3}(?:\.\d{3})*),(\d)\s+(\d)\b/g, "$1,$2$3")
        .replace(/(\d{1,3}(?:\.\d{3})*)\s*,\s*(\d{2})\b/g, "$1,$2")
        .replace(/\s+/g, " ")
        .trim();
    }

    /** Reune acentos que o PDF separou: "ABRA Ç ADEIRA" → "ABRAÇADEIRA". */
    function juntarAcentosSoltos(value) {
      var CURTAS = /^(de|da|do|e|a|o|em|com|por|para|na|no|ao|aos|as|os|dos|das|um|uma)$/i;
      // "À" fica de fora: é palavra inteira ("DESTINADO À UNIÃO"), nunca pedaço.
      var noMeio = /([A-Za-zÀ-ÿ]+)\s+([ÇÃÕÁÉÍÓÚÂÊÔÜçãõáéíóúâêôü]{1,2})\s+([A-Za-zÀ-ÿ]+)/g;
      var noInicio = /(^|[^A-Za-zÀ-ÿ])([ÇÃÕÁÉÍÓÚÂÊÔÜ]{1,2})\s+(?=[A-Za-zÀ-ÿ])/g;
      var out = String(value || "");
      var prev;
      do {
        prev = out;
        out = out
          .replace(noMeio, function (todo, palavra, acento, seguinte) {
            // "DE Á GUA": o acento abre a próxima palavra, não fecha a anterior.
            if (CURTAS.test(palavra) && seguinte.length > 2) return todo;
            // "Craspedia é um": verbo, não pedaço de palavra.
            if (acento === "é" && palavra.length >= 3) return todo;
            return palavra + acento + seguinte;
          })
          .replace(noInicio, "$1$2");
      } while (out !== prev);
      return out
        .replace(/(\d)\s+\.\s+(\d{3})\b/g, "$1.$2")
        .replace(/\b([A-Za-z])\s+([ºª])/g, "$1$2");
    }

    /** Tira cabeçalho/rodapé de página que o pdf.js mistura à descrição. */
    function limparLinhaMunicipio(value) {
      return String(value || "")
        .replace(/Assinado eletronicamente por[\s\S]*$/i, " ")
        .replace(/Edital\s+Preg\s*[ãa]\s*o\s+Eletr[\s\S]*?P\s*[áa]\s*gina\s*\d+/gi, " ")
        .replace(/VL\.\s*M\s*[ÁA]\s*X\./gi, " ")
        .replace(/ITEM\s+ESPECIFICA\s*[ÇC][ÕO]\s*ES\s+UNID\.\s*QTDE\./gi, " ")
        .replace(/^\s*UNIT\.\s*TOTAL\s*$/i, " ")
        .replace(/^\s*LOTE\s+N[º°]\s*0?1\s*[–-].*$/i, " ")
        .replace(/^\s*VALOR\s+VALOR\s*$/i, " ")
        .replace(/^\s*ITEM\s+DESCRI[ÇC][ÃA]O\s+QTD\s*$/i, " ")
        .replace(/^\s*UNIT[ÁA]RIO\s+TOTAL\s*$/i, " ")
        .replace(/^\s*COMISS[ÃA]O DE CONTRATA[ÇC][ÃA]O\s*$/i, " ")
        .replace(/^\s*ANEXO\s+I{1,3}\s*$/i, " ")
        .replace(/^\s*OR[ÇC]AMENTO DA ADMINISTRA.*$/i, " ")
        .replace(/^\s*ITE\s+QT\s*$/i, " ")
        .replace(/^\s*COD\.\s*-\s*PRODUTO.*$/i, " ")
        .replace(/^\s*M\s+DE\s*$/i, " ")
        .replace(/^\s*R\$\s+R\$\s*$/i, " ")
        .replace(/^\s*Prefeitura Municipal de[^\n]*$/i, " ")
        .replace(/^\s*ESTADO DO PARAN[ÁA]\s*$/i, " ")
        .replace(/^\s*SOLICITA[ÇC][ÃA]O DE CONTRATA[ÇC][ÃA]O[^\n]*$/i, " ")
        .replace(/^\s*\d{1,3}\s*\/\s*\d{1,3}\s*$/, " ")
        .replace(/^\s*_+\s*$/, " ")
        .replace(/Rua Passos de Oliveira[^\n]*/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    function cleanMunicipalDescription(value, limit) {
      var text = juntarAcentosSoltos(
        String(value || "")
          .replace(/----- PAGE \d+ -----/gi, " ")
          .replace(/\s+/g, " ")
      ).trim();
      var max = Number(limit) || 380;
      if (text.length > max) text = text.slice(0, max).replace(/\s+\S*$/, "");
      return text.trim();
    }

    /**
     * Nestes quadros a linha de preços fica no MEIO da célula: o texto entre
     * duas linhas de preço traz o fim da descrição anterior seguido do nome do
     * próximo produto. Junta as duas metades para cada item.
     */
    function montarDescricoesMunicipio(lines, rows, corte, cortarPrimeiro) {
      var blocos = [];
      for (var k = 0; k < rows.length; k++) {
        var from = k > 0 ? rows[k - 1].line + 1 : 0;
        blocos.push(lines.slice(from, rows[k].line));
      }
      // O primeiro bloco não tem sobra de item anterior — cortar ali só perde texto.
      var cortes = blocos.map(function (linhas, idx) {
        return idx === 0 && !cortarPrimeiro ? 0 : corte(linhas, rows[idx].inline);
      });
      var descs = [];
      for (var r = 0; r < rows.length; r++) {
        var bloco = blocos[r].join(" ");
        var inicio = bloco.slice(cortes[r]);
        var fim =
          r + 1 < rows.length ? blocos[r + 1].join(" ").slice(0, cortes[r + 1]) : "";
        descs.push(inicio + " " + String(rows[r].inline || "") + " " + fim);
      }
      return descs;
    }

    /**
     * O texto da célula é justificado, então só a última linha do parágrafo
     * fica curta. É nela que termina a descrição do item anterior. Devolve o
     * índice da linha onde começa o produto seguinte, ou -1.
     */
    function linhaInicioProduto(linhas) {
      if (linhas.length < 2) return -1;
      var maior = 0;
      for (var i = 0; i < linhas.length; i++) {
        if (linhas[i].length > maior) maior = linhas[i].length;
      }
      if (maior < 20) return -1;
      // Uma frase terminar exatamente no fim da linha é raro no meio de um
      // parágrafo justificado: quase sempre é o fim da célula do item anterior.
      // Havendo mais de uma candidata, vence a mais curta.
      var comPonto = -1;
      var menorComPonto = Infinity;
      var curtaSemPonto = -1;
      for (var j = 0; j < linhas.length; j++) {
        var len = linhas[j].length;
        if (/[.;]$/.test(linhas[j])) {
          if (len < maior * 0.85 && len < menorComPonto) {
            menorComPonto = len;
            comPonto = j + 1;
          }
        } else if (len < maior * 0.75) {
          curtaSemPonto = j + 1;
        }
      }
      return comPonto > 0 ? comPonto : curtaSemPonto;
    }

    function offsetDaLinha(linhas, idx) {
      return idx <= 0 ? 0 : linhas.slice(0, idx).join(" ").length + 1;
    }

    /** Cambé / Itapejara: corta no fim do parágrafo do item anterior. */
    function corteMunicipio(linhas, inline) {
      var j = linhaInicioProduto(linhas);
      if (j > 0) return offsetDaLinha(linhas, j);
      var bloco = linhas.join(" ");
      var m = /[A-Za-zÀ-ÿ]\.\s+(?=[A-ZÀ-Ý])/.exec(bloco + " " + String(inline || ""));
      return m ? Math.min(m.index + m[0].length, bloco.length) : 0;
    }

    /** São José: cada produto começa no código "140953 - (…". */
    function corteCodigoProduto(linhas) {
      var bloco = linhas.join(" ");
      var re = /\b\d{5,6}\s*-\s*\(/g;
      var ultimo = null;
      var m;
      while ((m = re.exec(bloco)) !== null) ultimo = m;
      return ultimo ? ultimo.index : 0;
    }

    function splitCambeBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var start = t.search(/3\.\s*DESCRI\s*ÇÃ\s*O DETALHADA/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/4\.\s*COMPATIBILIDADE/i);
      if (end > 100) region = region.slice(0, end);
      var lines = [];
      region.split("\n").forEach(function (raw) {
        var s = limparLinhaMunicipio(raw);
        if (s) lines.push(s);
      });
      for (var h = 0; h < lines.length; h++) {
        if (/^EXCLUSIVO\s+ME/i.test(lines[h])) {
          lines = lines.slice(h + 1);
          break;
        }
      }

      var row =
        /\b(\d{1,3})\b(.*?)\b(unidade|cento|metro|pe[cç]a|par|rolo|caixa|kit|jogo|kg|k\s*g|conjunto)\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/i;
      var rows = [];
      var expected = 1;
      for (var i = 0; i < lines.length; i++) {
        var m = row.exec(repairMunicipalMoney(lines[i]));
        if (!m || parseInt(m[1], 10) !== expected) continue;
        var qtd = utils.parseBrNum(m[4]);
        var vu = utils.parseBrNum(m[5]);
        var vt = utils.parseBrNum(m[6]);
        var rel = Math.abs(qtd * vu - vt) / Math.max(vt, 1);
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0) || rel > 0.025) continue;
        rows.push({
          line: i,
          item: expected,
          qtd: qtd,
          und: m[3],
          vu: vu,
          vt: vt,
          inline: m[2]
        });
        expected++;
      }
      if (rows.length < 2) return [];

      var descs = montarDescricoesMunicipio(lines, rows, corteMunicipio);
      var out = [];
      for (var r = 0; r < rows.length; r++) {
        var packed = packMunicipioRow(
          rows[r].item,
          rows[r].qtd,
          rows[r].und,
          cleanMunicipalDescription(descs[r], 1200),
          rows[r].vu,
          rows[r].vt
        );
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    function splitItapejaraBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var start = t.search(/LOTE\s+N[º°]\s*0?1\s*[–-]\s*MATERIAIS/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/O valor total para os materiais propostos/i);
      if (end > 100) region = region.slice(0, end);
      var lines = [];
      region.split("\n").forEach(function (raw) {
        var s = limparLinhaMunicipio(raw);
        if (s) lines.push(s);
      });
      var money = "([0-9]{1,3}(?:\\.[0-9]{3})*,[0-9]{2}|[0-9]+,[0-9]{2})";
      var rows = [];
      var expected = 1;
      for (var i = 0; i < lines.length; i++) {
        var row = new RegExp(
          "(?:^|\\s)0?" +
            expected +
            "\\s+(.*?)\\s*(\\d{1,4})\\s+R\\$\\s*" +
            money +
            "\\s+R\\$\\s*" +
            money,
          "i"
        );
        var m = row.exec(repairMunicipalMoney(lines[i]));
        if (!m) continue;
        var qtd = utils.parseBrNum(m[2]);
        var vu = utils.parseBrNum(m[3]);
        var vt = utils.parseBrNum(m[4]);
        var rel = Math.abs(qtd * vu - vt) / Math.max(vt, 1);
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0) || rel > 0.025) continue;
        rows.push({
          line: i,
          item: expected,
          qtd: qtd,
          und: "UN",
          vu: vu,
          vt: vt,
          inline: m[1]
        });
        expected++;
      }
      if (rows.length < 2) return [];

      var descs = montarDescricoesMunicipio(lines, rows, corteMunicipio);
      var out = [];
      for (var r = 0; r < rows.length; r++) {
        var packed = packMunicipioRow(
          rows[r].item,
          rows[r].qtd,
          rows[r].und,
          cleanMunicipalDescription(descs[r], 1200),
          rows[r].vu,
          rows[r].vt
        );
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Termo de Referência / BLL: ITEM DESCRIÇÃO UNID QTDE VALOR UNIT. VALOR TOTAL
     * Ex.: Mauá da Serra — METROS/PEÇAS/ROLOS/UNIDADE + preços (95 itens).
     *
     * Não depende de sequência rígida 1..N (quebrava no 1º item difícil).
     * Âncoras = UND + QTD + VU + VT com qtd×vu ≈ vt; depois associa o nº do item.
     */
    function splitTermoReferenciaUndBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var start = t.search(
        /ITEM\s+DESCRI[CÇ][AÃ]O\s+UNID\.?\s+QTDE|1\.2\.\s*Do\s+Quantitativo\s+e\s+Valor\s+Estimado/i
      );
      if (start < 0) {
        start = t.search(
          /\b1\s+CABO\s+EL[EÉ]TRICO[\s\S]{0,400}?METROS\s+\d{2,}\s+\d+,\d{2}/i
        );
      }
      if (start < 0) {
        start = t.search(
          /\b(?:METROS|PE[CÇ]AS|ROLOS)\s+\d{2,}\s+\d{1,3}(?:\.\d{3})*,\d{2}\s+\d{1,3}(?:\.\d{3})*,\d{2}/i
        );
      }
      if (start < 0) return [];

      var region = t.slice(start);
      var end = region.search(
        /O\s+valor\s+total\s+estimado\s+da\s+contrata[cç][aã]o|TOTAL\s+939[\d.,]*|ANEXO\s+II\s+MODELO\s+DE\s+PROPOSTA|MODELO\s+DE\s+PROPOSTA\s+COMERCIAL/i
      );
      if (end > 200) region = region.slice(0, end);

      region = region.replace(
        /\n?\s*\d{1,2}\.\s*(?:FUNDAMENTA[CÇ][AÃ]O|DOS\s+REQUISITOS|ADEQUA[CÇ][AÃ]O|EXECU[CÇ][AÃ]O)[^\n]{0,180}/gi,
        "\n"
      );

      var flat = region
        .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, " ")
        .replace(/\bUNIDAD\s*E\b/gi, "UNIDADE")
        .replace(/\bITEM\s+DESCRI[CÇ][AÃ]O\s+UNID\.?\s+QTDE\.?\s+VALOR\s+UNIT\.?\s*R\$\s*VALOR\s+TOTAL\s*R\$/gi, " ")
        .replace(/\bVALOR\s+UNIT\.?\s*R\$/gi, " ")
        .replace(/\bVALOR\s+TOTAL\s*R\$/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

      var unds = "METROS|METRO|PE[CÇ]AS|PE[CÇ]A|PCS|ROLOS|ROLO|UNIDADE|UNIDAD|UNID\\.?|UND\\.?";
      var money = "(\\d{1,3}(?:\\.\\d{3})*,\\d{2}|\\d+,\\d{2})";
      var anchorRe = new RegExp(
        "\\b(" + unds + ")\\s+(\\d{1,6}(?:\\.\\d{3})?)\\s+" + money + "\\s+" + money,
        "gi"
      );

      var anchors = [];
      var am;
      while ((am = anchorRe.exec(flat)) !== null) {
        var qtd = utils.parseBrNum(am[2]);
        var vu = utils.parseBrNum(am[3]);
        var vt = utils.parseBrNum(am[4]);
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) continue;
        var rel = Math.abs(qtd * vu - vt) / Math.max(vt, 1);
        // tolerante a arredondamento (ex.: 2 × 1785,66)
        if (rel > 0.08) continue;
        var und = String(am[1] || "UN").toUpperCase().replace(/\.$/, "");
        if (/^PE[CÇ]AS?$/i.test(und) || und === "PCS" || und === "PC" || und === "PÇ") und = "PEÇA";
        if (/^ROLOS$/i.test(und)) und = "ROLO";
        if (/^METROS$/i.test(und)) und = "METRO";
        if (/^UNIDAD(E)?$/i.test(und) || /^UNID$/i.test(und) || /^UND$/i.test(und) || und === "UNI")
          und = "UN";
        anchors.push({
          und: und,
          qtd: qtd,
          vu: vu,
          vt: vt,
          index: am.index,
          end: am.index + am[0].length,
          undLen: am[1].length
        });
      }
      if (anchors.length < 2) return [];

      function findItemNo(before, prefer) {
        // Nº do item imediatamente antes da descrição (último candidato plausível)
        var re = /\b(\d{1,3})\s+(?=[A-Za-zÀ-ú(])/g;
        var last = null;
        var m;
        while ((m = re.exec(before)) !== null) {
          var n = parseInt(m[1], 10);
          if (n < 1 || n > 500) continue;
          // evita capturar "80 Ampères", "12 Polos", bitolas etc. no meio da desc
          // preferimos o que está mais à esquerda só se for o esperado
          last = { n: n, at: m.index, len: m[0].length };
        }
        if (!last) return null;
        if (prefer > 0) {
          // Se há "prefer" (próximo esperado) no fim do trecho, use-o
          var prefRe = new RegExp(
            "\\b" + prefer + "\\s+(?=[A-Za-zÀ-ú(])(?![\\s\\S]{0,40}\\b" + prefer + "\\s+)",
            "i"
          );
          // busca a última ocorrência de `prefer` no before
          var p;
          var best = null;
          var prefScan = new RegExp("\\b(" + prefer + ")\\s+(?=[A-Za-zÀ-ú(])", "g");
          while ((p = prefScan.exec(before)) !== null) {
            best = { n: prefer, at: p.index, len: p[0].length };
          }
          if (best) return best;
        }
        return last;
      }

      var byItem = {};
      var expected = 1;
      for (var a = 0; a < anchors.length; a++) {
        var prevEnd = a > 0 ? anchors[a - 1].end : 0;
        var before = flat.slice(prevEnd, anchors[a].index);
        var hit = findItemNo(before, expected);
        // fallback: procura expected em toda a janela antes do âncora (até 500 chars)
        if (!hit || (hit.n !== expected && expected <= 200)) {
          var win = before.slice(Math.max(0, before.length - 500));
          var expHit = null;
          var er = new RegExp("\\b(" + expected + ")\\s+(?=[A-Za-zÀ-ú(])", "g");
          var em;
          while ((em = er.exec(win)) !== null) {
            expHit = {
              n: expected,
              at: prevEnd + Math.max(0, before.length - 500) + em.index,
              len: em[0].length
            };
          }
          if (expHit) hit = { n: expected, at: expHit.at - prevEnd, len: expHit.len };
        }
        if (!hit) continue;

        var descStart = prevEnd + hit.at + hit.len;
        var desc = flat.slice(descStart, anchors[a].index).replace(/\s+/g, " ").trim();
        desc = desc
          .replace(/\b\d{1,2}\.\s*(?:FUNDAMENTA[CÇ][AÃ]O|DOS\s+REQUISITOS)[\s\S]{0,180}$/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (desc.length < 3) continue;

        if (utils && typeof utils.enxugarDescricaoEdital === "function") {
          var slim = utils.enxugarDescricaoEdital(desc);
          if (slim && slim.length >= 8) desc = slim;
        }

        var itemNo = hit.n;
        // Evita sobrescrever item já bom com âncora falsa posterior
        if (byItem[itemNo] && byItem[itemNo].produto.length >= desc.length) {
          expected = itemNo + 1;
          continue;
        }

        var packed = packMunicipioRow(
          itemNo,
          anchors[a].qtd,
          anchors[a].und,
          desc,
          anchors[a].vu,
          anchors[a].vt
        );
        if (utils.isLinhaProdutoEdital(packed)) {
          byItem[itemNo] = packed;
          expected = itemNo + 1;
        }
      }

      var out = [];
      var keys = Object.keys(byItem)
        .map(function (k) {
          return parseInt(k, 10);
        })
        .filter(function (n) {
          return n > 0;
        })
        .sort(function (a, b) {
          return a - b;
        });
      for (var k = 0; k < keys.length; k++) out.push(byItem[keys[k]]);

      // Fallback: muitas âncoras válidas (qtd×vu≈vt) mas poucos nºs associados
      // (pdf.js embaralha "12 Polos" / quebras). Usa ordem das âncoras = itens 1..N.
      if (anchors.length >= 40 && out.length < Math.floor(anchors.length * 0.7)) {
        var seq = [];
        for (var s = 0; s < anchors.length; s++) {
          var prev = s > 0 ? anchors[s - 1].end : 0;
          var chunk = flat.slice(prev, anchors[s].index).replace(/\s+/g, " ").trim();
          // remove nº do item no início, se houver
          chunk = chunk.replace(/^\d{1,3}\s+/, "").trim();
          chunk = chunk
            .replace(/\b\d{1,2}\.\s*(?:FUNDAMENTA[CÇ][AÃ]O|DOS\s+REQUISITOS)[\s\S]{0,180}/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (chunk.length < 3) chunk = "Item " + (s + 1);
          if (utils && typeof utils.enxugarDescricaoEdital === "function") {
            var slim2 = utils.enxugarDescricaoEdital(chunk);
            if (slim2 && slim2.length >= 8) chunk = slim2;
          }
          var packed2 = packMunicipioRow(
            s + 1,
            anchors[s].qtd,
            anchors[s].und,
            chunk,
            anchors[s].vu,
            anchors[s].vt
          );
          if (utils.isLinhaProdutoEdital(packed2)) seq.push(packed2);
        }
        if (seq.length > out.length) out = seq;
      }

      return out;
    }

    /**
     * Jandaia do Sul / Elotech Anexo I:
     *   ITEM  UNIDADE  QTD  CATMAT  ESPECIFICAÇÃO  UNITÁRIO  TOTAL
     *   01    Rolo     60   604126  Mangueira…     1.102,88  66.172,80
     * O THEO pega "01 Rolo" e perde qtd/preço; números no meio da descrição
     * (ex.: 19 Unidade, 40 metros) viram lote fora de ordem.
     */
    function splitJandaiaCatmatBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (
        !/ITEM\s+CATMAT\s+ESPECIFICA/i.test(t) &&
        !(/Jandaia\s+do\s+Sul/i.test(t) &&
          /\b\d{1,2}\s+(?:Rolo|Unidade|Pacote)\s+\d{1,5}\s+\d{5,8}\s+/i.test(t))
      ) {
        return [];
      }
      var undAlt =
        "ROLOS?|UNIDADE|UNID\\.?|UND\\.?|UN|PACOTES?|CAIXA|CX|PAR|KIT|METROS?|PE[CÇ]AS?";
      var flat = t
        .replace(
          /CNPJ:\s*[\d.\/-]+[\s\S]{0,220}?(?:Elotech Assinatura[^\n]*|Verifique[^\n]*)/gi,
          "\n"
        )
        .replace(
          /PREFEITURA MUNICIPAL DE JANDAIA DO SUL[\s\S]{0,120}?www\.jandaiadosul\.pr\.gov\.br/gi,
          "\n"
        )
        .replace(/\s+/g, " ")
        .trim();
      var re = new RegExp(
        "(?:^|\\s)(\\d{1,2})\\s+(?:(" +
          undAlt +
          ")\\s+)?(\\d{1,5})\\s+(\\d{5,8})(?=\\s)",
        "gi"
      );
      var anchors = [];
      var m;
      var lastUnd = "UN";
      while ((m = re.exec(flat)) !== null) {
        var itemNo = parseInt(m[1], 10);
        var qtd = utils.parseBrNum(m[3]);
        if (!(itemNo >= 1 && itemNo <= 80) || !(qtd > 0)) continue;
        var und = m[2] ? m[2] : lastUnd;
        if (m[2]) lastUnd = m[2];
        var pos = m.index;
        if (m[0].charAt(0) === " " || m[0].charAt(0) === "\t") pos = m.index + 1;
        anchors.push({
          itemNo: itemNo,
          und: und,
          qtd: qtd,
          cod: m[4],
          index: pos,
          headEnd: m.index + m[0].length
        });
      }
      if (anchors.length < 4) return [];

      function firstPricePair(str, qtdHint) {
        var all = [];
        var reP =
          /\s+(\d{1,3}(?:\.\d{3})*,\d{2,4}|\d+[.,]\d{2,4})\s+(\d{1,3}(?:\.\d{3})*,\d{2}|\d+[.,]\d{2})(?=\s|$)/g;
        var pm;
        var qtdN = Number(qtdHint) || 0;
        while ((pm = reP.exec(str)) !== null) {
          if (/^\d{1,3}(\.\d{3})+$/.test(pm[1])) {
            reP.lastIndex = pm.index + 1;
            continue;
          }
          var u = utils.parseBrNum(pm[1]);
          var tot = utils.parseBrNum(pm[2]);
          if (!(u > 0) || !(tot > 0)) continue;
          var rel =
            qtdN > 0
              ? Math.abs(qtdN * u - tot) / Math.max(Math.abs(tot), Math.abs(qtdN * u), 1)
              : 1;
          all.push({
            unit: u,
            total: tot,
            index: pm.index,
            len: pm[0].length,
            rel: rel
          });
        }
        var exact = null;
        for (var p = 0; p < all.length; p++) {
          if (all[p].rel <= 0.02) {
            exact = all[p];
            break;
          }
        }
        return exact || all[0] || null;
      }

      var byItem = {};
      for (var i = 0; i < anchors.length; i++) {
        var nextIdx = i + 1 < anchors.length ? anchors[i + 1].index : flat.length;
        var body = flat.slice(anchors[i].headEnd, nextIdx);
        var cut = body.search(
          /\b(?:OBS\s*:|Total\s+\d{1,3}(?:\.\d{3})*,\d{2}|1\.2\.\d+\.|ITEM\s+CATMAT)\b/i
        );
        if (cut > 20) body = body.slice(0, cut);
        var pair = firstPricePair(body, anchors[i].qtd);
        var vu = pair ? pair.unit : 0;
        var vt = pair ? pair.total : 0;
        var desc = body;
        var after = "";
        if (pair) {
          desc = body.slice(0, pair.index);
          after = body.slice(pair.index + pair.len);
        }
        desc = String(desc || "").replace(/\s+/g, " ").trim();
        after = String(after || "")
          .replace(/\bCNPJ:\s*[\d.\/-]+[\s\S]{0,80}/gi, " ")
          .replace(/\bFone:\s*\(?\d{2}\)?[\d\s.-]+/gi, " ")
          .replace(/Pra[cç]a do Caf[eé][\s\S]{0,80}/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (after && after.length >= 8) {
          desc = (desc + " " + after).replace(/\s+/g, " ").trim();
        }
        desc = desc.replace(/\b\d{1,2}\s+\d{1,5}\s+\d{5,8}\b/g, " ").replace(/\s+/g, " ").trim();
        if (desc.length > 700) desc = desc.slice(0, 700).replace(/\s+\S*$/, "");
        if (!desc || desc.length < 4) {
          desc = "Item " + anchors[i].itemNo + " CATMAT " + anchors[i].cod;
        }
        var packed = packMunicipioRow(
          anchors[i].itemNo,
          anchors[i].qtd,
          anchors[i].und,
          desc,
          vu,
          vt
        );
        if (!utils.isLinhaProdutoEdital(packed)) continue;
        var n = anchors[i].itemNo;
        var prev = byItem[n];
        if (!prev) {
          byItem[n] = packed;
        } else if (packed.editalVunit > 0 && !prev.editalVunit) {
          byItem[n] = packed;
        } else if (
          packed.editalVunit > 0 &&
          prev.editalVunit > 0 &&
          packed.produto.length > prev.produto.length &&
          packed.produto.length < 420
        ) {
          byItem[n] = packed;
        }
      }

      var keys = Object.keys(byItem)
        .map(function (k) {
          return parseInt(k, 10);
        })
        .filter(function (n) {
          return n > 0;
        })
        .sort(function (a, b) {
          return a - b;
        });
      var out = [];
      for (var k = 0; k < keys.length; k++) out.push(byItem[keys[k]]);
      return out;
    }

    function foldCeu(s) {
      return utils.fold(String(s || "")).toLowerCase();
    }

    function looksLikeCeuAzul(raw) {
      var f = foldCeu(raw);
      return (
        f.indexOf("ceu azul") >= 0 ||
        (f.indexOf("lotes exclusivos me epp") >= 0 &&
          f.indexOf("descricao do produto") >= 0)
      );
    }

    /**
     * Céu Azul / BLL — Anexo 01 Termo de Referência:
     * ITEM | QTD | UN | DESCRIÇÃO | UNITÁRIO (3–4 casas) | TOTAL (3–4 casas)
     * Ex.: 1 68 UN ABRAÇADEIRA UNIVERSAL PARA … 27,9200 1.898,5600
     * Sem classe unicode no regex: o build ofusca e o THEO voltava a ganhar.
     */
    function splitCeuAzulBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (!looksLikeCeuAzul(t)) return [];
      var start = t.indexOf("Lotes exclusivos ME EPP");
      if (start < 0) start = t.indexOf("Lotes exclusivos ME EPP".toLowerCase());
      if (start < 0) {
        var fAll = foldCeu(t);
        var at = fAll.indexOf("lotes exclusivos me epp");
        if (at < 0) at = fAll.indexOf("qtde. estima");
        if (at < 0) at = fAll.indexOf("1 68 un ");
        if (at >= 0) {
          var iOrig = 0;
          var iFold = 0;
          while (iOrig < t.length && iFold < at) {
            var one = utils.fold(t.charAt(iOrig));
            iOrig++;
            if (one) iFold += one.length;
          }
          start = iOrig;
        }
      }
      if (start < 0) return [];
      var region = t.slice(start);
      var fReg = foldCeu(region);
      var endFold = fReg.indexOf("valor maximo estimado do processo");
      if (endFold < 0) endFold = fReg.indexOf("1.2 criterio de julgamento");
      if (endFold > 80) {
        var eOrig = 0;
        var eFold = 0;
        while (eOrig < region.length && eFold < endFold) {
          var oneE = utils.fold(region.charAt(eOrig));
          eOrig++;
          if (oneE) eFold += oneE.length;
        }
        region = region.slice(0, eOrig);
      }
      region = region
        .replace(/MUNIC.PIO DE C.U AZUL[\s\S]{0,260}?P.gina\s+\d+\s*\/\s*\d+/gi, "\n")
        .replace(/Edital Preg.o Eletr.nico N.?\s*[\d./]+[^\n]{0,100}/gi, "\n")
        .replace(/PREG.O ELETR.NICO N.?\s*[\d./]+[^\n]{0,120}/gi, "\n")
        .replace(/Forma Eletr.nica\.?/gi, "\n")
        .replace(/ANEXO\s*0?1[^\n]{0,80}/gi, "\n")
        .replace(/TERMO DE REFER.NCIA[^\n]{0,90}/gi, "\n")
        .replace(/Aten.{0,3}o:\s*Lotes exclusivos ME EPP/gi, "\n");
      var flat = region.replace(/\s+/g, " ").trim();
      var reUnd =
        "(?:^|\\s)(\\d{1,3})\\s+(\\d{1,5})\\s+(UNI|UNID\\.?|UND\\.?|UN|PCS|PC|P\\u00C7|KG|MT|METROS?|CX|CAIXA|BR|BARRA)(?=\\s)";
      var anchors = [];
      String(flat).replace(new RegExp(reUnd, "gi"), function (whole, itemRaw, qtdRaw, undRaw, idx) {
        var itemNo = parseInt(itemRaw, 10);
        var qtd = utils.parseBrNum(qtdRaw);
        if (!(itemNo >= 1 && itemNo <= 400) || !(qtd > 0)) return whole;
        var pos = idx;
        if (whole.charAt(0) === " " || whole.charAt(0) === "\t") pos = idx + 1;
        anchors.push({
          itemNo: itemNo,
          qtd: qtd,
          und: undRaw,
          index: pos,
          headEnd: idx + whole.length
        });
        return whole;
      });
      if (anchors.length < 8) return [];

      function firstPricePairCeu(str, qtdHint) {
        var all = [];
        var qtdN = Number(qtdHint) || 0;
        function pushPair(uRaw, tRaw, index, len) {
          var u = utils.parseBrNum(uRaw);
          var tot = utils.parseBrNum(tRaw);
          if (!(u > 0) || !(tot > 0)) return;
          var rel =
            qtdN > 0
              ? Math.abs(qtdN * u - tot) / Math.max(Math.abs(tot), Math.abs(qtdN * u), 1)
              : 1;
          all.push({ unit: u, total: tot, index: index, len: len, rel: rel });
        }
        String(str).replace(
          /(\d{1,3}(?:\.\d{3})*,\d{3,4}|\d+,\d{3,4})\s+(\d{1,3}(?:\.\d{3})*,\d{3,4}|\d+,\d{3,4})(?=\s|$)/g,
          function (whole, uRaw, tRaw, idx) {
            pushPair(uRaw, tRaw, idx, whole.length);
            return whole;
          }
        );
        String(str).replace(
          /(\d{1,3}(?:\.\d{3})*,\d{3})(\d{1,3}(?:\.\d{3})*,\d{3,4})/g,
          function (whole, uRaw, tRaw, idx) {
            pushPair(uRaw, tRaw, idx, whole.length);
            return whole;
          }
        );
        var exact = null;
        for (var p = 0; p < all.length; p++) {
          if (all[p].rel <= 0.02) {
            exact = all[p];
            break;
          }
        }
        return exact || all[0] || null;
      }

      var byItemC = {};
      for (var i = 0; i < anchors.length; i++) {
        var nextIdx = i + 1 < anchors.length ? anchors[i + 1].index : flat.length;
        var body = flat.slice(anchors[i].headEnd, nextIdx);
        var pair = firstPricePairCeu(body, anchors[i].qtd);
        var vu = pair ? pair.unit : 0;
        var vt = pair ? pair.total : 0;
        var desc = body;
        var after = "";
        if (pair) {
          desc = body.slice(0, pair.index);
          after = body.slice(pair.index + pair.len);
        }
        desc = String(desc || "").replace(/\s+/g, " ").trim();
        after = String(after || "")
          .replace(
            /\b(?:MUNIC.PIO DE C.U AZUL|P.gina\s+\d+|Forma Eletr.nica|ANEXO\s*0?1|TERMO DE REFER.NCIA)\b[\s\S]{0,80}/gi,
            " "
          )
          .replace(/\s+/g, " ")
          .trim();
        if (after && after.length >= 2) {
          desc = (desc + " " + after).replace(/\s+/g, " ").trim();
        }
        desc = desc
          .replace(/\bN[ºo°]\s*Item\b/gi, " ")
          .replace(/\bQtde\.?\s*Estima\w*\b/gi, " ")
          .replace(/\bValor\s+(?:Unit[aá]rio|Total)\b/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (desc.length > 700) desc = desc.slice(0, 700).replace(/\s+\S*$/, "");
        if (!desc || desc.length < 3) {
          desc = "Item " + anchors[i].itemNo;
        }
        if (!(vu > 0) || !(vt > 0)) continue;
        var packed = packMunicipioRow(
          anchors[i].itemNo,
          anchors[i].qtd,
          anchors[i].und,
          desc,
          vu,
          vt
        );
        if (!utils.isLinhaProdutoEdital(packed)) continue;
        var n = anchors[i].itemNo;
        var prev = byItemC[n];
        if (!prev) {
          byItemC[n] = packed;
        } else if (packed.editalVunit > 0 && !prev.editalVunit) {
          byItemC[n] = packed;
        } else if (
          packed.editalVunit > 0 &&
          prev.editalVunit > 0 &&
          packed.produto.length > prev.produto.length &&
          packed.produto.length < 420
        ) {
          byItemC[n] = packed;
        }
      }

      var keysC = Object.keys(byItemC)
        .map(function (k) {
          return parseInt(k, 10);
        })
        .filter(function (n) {
          return n > 0;
        })
        .sort(function (a, b) {
          return a - b;
        });
      var outC = [];
      for (var kc = 0; kc < keysC.length; kc++) outC.push(byItemC[keysC[kc]]);
      return outC.length >= 8 ? outC : [];
    }

    function repairSplitRs(s) {
      s = String(s || "");
      s = s.replace(/R\$\s*/g, " R$ ");
      s = s.replace(/(\d),(\d)\s+(\d)(?=\s|$)/g, "$1,$2$3");
      s = s.replace(/(\d),\s+(\d{2})(?=\s|$)/g, "$1,$2");
      s = s.replace(/(\d{1,3})\s+(\d{3}),(\d{2})/g, "$1.$2,$3");
      return s.replace(/\s+/g, " ").trim();
    }

    function moneyBrRe() {
      return "(\\d{1,3}(?:\\.\\d{3})*,\\d{2}|\\d+,\\d{2})";
    }

    function collectBrMoney(s, requireRs) {
      var out = [];
      var re = requireRs
        ? new RegExp("R\\$\\s*" + moneyBrRe(), "g")
        : new RegExp(moneyBrRe() + "(?![mM]\\b)", "g");
      String(s || "").replace(re, function (w, m, idx) {
        var n = utils.parseBrNum(m);
        if (n > 0) out.push({ n: n, idx: idx, raw: m });
        return w;
      });
      return out;
    }

    function piraquaraStartsLower(t) {
      var ch = String(t || "").charAt(0);
      if (!ch) return false;
      return ch !== ch.toUpperCase();
    }

    function piraquaraHasPrefix(f, list) {
      var i;
      for (i = 0; i < list.length; i++) {
        if (f.indexOf(list[i]) === 0) return true;
      }
      return false;
    }

    function piraquaraIsLead(s) {
      var t = String(s || "").replace(/\s+/g, " ").trim();
      if (!t) return true;
      var f = foldCeu(t);
      var ch = t.charAt(0);
      if (piraquaraStartsLower(t)) return true;
      if ("([/.,;:%".indexOf(ch) >= 0) return true;
      if (ch >= "0" && ch <= "9") return true;
      var w0 = t.split(" ")[0] || "";
      var w0c = w0.replace(/[.,;:()]/g, "");
      if (w0c.length >= 2 && w0c.length <= 8 && w0c === w0c.toUpperCase() && w0c !== w0c.toLowerCase()) {
        return true;
      }
      return piraquaraHasPrefix(f, [
        "grupo ",
        "mat.",
        "mat ",
        "item ",
        "descricao",
        "valor unit",
        "valor total",
        "quant",
        "unidade",
        "eletrico",
        "hidraulico",
        "ferramenta",
        "pintura",
        "epis",
        "eletronico",
        "carrinho transporte",
        "pagina ",
        "camara municipal",
        "pregao eletronic",
        "uasg",
        "descricao dos itens",
        "termo de referencia",
        "o produto",
        "o modelo",
        "cor:",
        "cor ",
        "tipo:",
        "tipo ",
        "material",
        "tensao",
        "potencia",
        "dimensoes",
        "padrao",
        "aplicacao",
        "normas",
        "norma ",
        "referencia",
        "certificacao",
        "acessorios",
        "requisitos",
        "caracteristicas",
        "itens inclusos",
        "especificacao",
        "acompanha",
        "acondicionamento",
        "compatibilidade",
        "configuracao",
        "acabamento",
        "apresentacao",
        "categoria",
        "comprimento",
        "espessura",
        "diametro",
        "temperatura",
        "isolacao",
        "condutor",
        "composto",
        "policloreto",
        "cobertura",
        "externa",
        "propriedades",
        "profundidade",
        "sistema de",
        "operacao",
        "conformidade",
        "maxima",
        "corrente",
        "conexao",
        "design",
        "medida ",
        "equipado",
        "destinado",
        "indicad",
        "fabricado",
        "classe ",
        "tempera",
        "encordoamento",
        "isolamento",
        "embalagem",
        "inmetro",
        "abnt",
        "pvc ",
        "uv,",
        "uv ",
        "kgf",
        "minima ",
        "minimo ",
        "entre ",
        "ate ",
        "metal ",
        "vinila",
        "cobre ",
        "preta",
        "branco",
        "branca",
        "galao",
        "uso ",
        "validade",
        "caixa com",
        "compativel",
        "termoplastico",
        "deve ",
        "sobrepor",
        "premium",
        "tela ",
        "lisa",
        "cinza",
        "plastico",
        "mhz",
        "obrigator",
        "construtivo",
        "nominal ",
        "wetzel",
        "tramontina"
      ]);
    }

    function piraquaraCellText(cells, x0, x1) {
      var parts = [];
      var i;
      for (i = 0; i < (cells || []).length; i++) {
        var c = cells[i];
        var x = Number(c.x) || 0;
        if (x >= x0 && x < x1) parts.push(String(c.text || "").trim());
      }
      return parts.join(" ").replace(/\s+/g, " ").trim();
    }

    function piraquaraRowText(row) {
      return piraquaraCellText((row && row.cells) || [], -10, 9000);
    }

    function piraquaraSkipHeader(t) {
      var f = foldCeu(t);
      if (!f) return true;
      if (piraquaraHasPrefix(f, ["grupo ", "pagina ", "camara municipal", "uasg", "pregao eletronic"])) {
        return true;
      }
      if (f === "quant" || f === "quant." || f === "unidade" || f === "mat." || f === "eletrico") {
        return true;
      }
      if (f.indexOf("valor unit") >= 0 && f.indexOf("item") >= 0) return true;
      return false;
    }

    function piraquaraTitleFromLines(lines) {
      var i = 0;
      while (i < lines.length && piraquaraIsLead(lines[i])) i++;
      var t = lines.slice(i).join(" ").replace(/\s+/g, " ").trim();
      if (t.length > 180) {
        var cut = t.slice(0, 180);
        var sp = cut.lastIndexOf(". ");
        if (sp > 40) t = t.slice(0, sp + 1);
        else t = cut.replace(/\s+\S*$/, "");
      }
      return t;
    }

    function splitPiraquaraGeom(geom) {
      if (!geom || !geom.pages || !geom.pages.length) return [];
      var rows = [];
      var p;
      var r;
      for (p = 0; p < geom.pages.length; p++) {
        var list = (geom.pages[p] && geom.pages[p].rows) || [];
        for (r = 0; r < list.length; r++) rows.push(list[r]);
      }
      var start = 0;
      var stop = rows.length;
      for (r = 0; r < rows.length; r++) {
        var fr = foldCeu(piraquaraRowText(rows[r]));
        if (start === 0 && fr.indexOf("descricao dos itens") >= 0) start = r;
        if (fr.indexOf("valor total maximo estimado") >= 0) {
          stop = r;
          break;
        }
      }
      if (start < 0) start = 0;
      var anchors = [];
      for (r = start; r < stop; r++) {
        var cells = (rows[r] && rows[r].cells) || [];
        var itemTxt = piraquaraCellText(cells, 118, 152);
        var itemNo = parseInt(itemTxt, 10);
        if (!(itemNo >= 1 && itemNo <= 250) || String(itemNo) !== String(itemTxt).replace(/\D/g, "")) {
          continue;
        }
        var qtyTxt = piraquaraCellText(cells, 300, 370);
        var right = repairSplitRs(piraquaraCellText(cells, 300, 600));
        var ms = collectBrMoney(right, true);
        if (ms.length < 2) ms = collectBrMoney(repairSplitRs(piraquaraRowText(rows[r])), true);
        if (ms.length < 2) continue;
        var qtd = utils.parseBrNum(qtyTxt);
        if (!(qtd > 0)) continue;
        var vu = ms[0].n;
        var vt = ms[ms.length - 1].n;
        if (!(vu > 0) || !(vt > 0)) continue;
        var rel = Math.abs(qtd * vu - vt) / Math.max(vt, qtd * vu, 1);
        if (rel > 0.12) continue;
        anchors.push({ row: r, itemNo: itemNo, qtd: qtd, vu: vu, vt: vt });
      }
      if (anchors.length < 8) return [];
      var byItem = {};
      var a;
      for (a = 0; a < anchors.length; a++) {
        var prevRow;
        if (a) prevRow = anchors[a - 1].row;
        else {
          prevRow = anchors[a].row - 18;
          if (prevRow < start) prevRow = start;
        }
        var lines = [];
        var rr;
        for (rr = prevRow + 1; rr < anchors[a].row; rr++) {
          var d = piraquaraCellText((rows[rr] && rows[rr].cells) || [], 155, 312);
          if (!d || piraquaraSkipHeader(d)) continue;
          var fd = foldCeu(d);
          if (fd.indexOf("fonte descricao") >= 0) continue;
          if (fd.indexOf("material de consumo") >= 0) continue;
          if (fd.indexOf("01 001") >= 0) continue;
          lines.push(d);
        }
        var desc = piraquaraTitleFromLines(lines);
        var onRow = piraquaraCellText((rows[anchors[a].row] && rows[anchors[a].row].cells) || [], 155, 312);
        if (onRow && desc && !piraquaraIsLead(onRow)) desc = (desc + " " + onRow).replace(/\s+/g, " ").trim();
        if (!desc || desc.length < 3) desc = "Item " + anchors[a].itemNo;
        if (desc.length > 180) {
          var cutG = desc.slice(0, 180);
          var spG = cutG.lastIndexOf(". ");
          desc = spG > 40 ? desc.slice(0, spG + 1) : cutG.replace(/\s+\S*$/, "");
        }
        var packed = packMunicipioRow(
          anchors[a].itemNo,
          anchors[a].qtd,
          "UN",
          desc,
          anchors[a].vu,
          anchors[a].vt
        );
        if (utils.isLinhaProdutoEdital(packed) && !byItem[anchors[a].itemNo]) {
          byItem[anchors[a].itemNo] = packed;
        }
      }
      var keys = Object.keys(byItem)
        .map(function (k) {
          return parseInt(k, 10);
        })
        .sort(function (a, b) {
          return a - b;
        });
      var out = [];
      for (a = 0; a < keys.length; a++) out.push(byItem[keys[a]]);
      return out.length >= 8 ? out : [];
    }

    /**
     * Camara de Piraquara — TR por grupo/topico (celula alta: nome no topo).
     */
    function splitPiraquaraBlocks(full, geom) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var f = foldCeu(t);
      if (f.indexOf("piraquara") < 0) return [];
      if (f.indexOf("valor unit") < 0 && f.indexOf("descricao dos itens") < 0) return [];
      var geo = splitPiraquaraGeom(geom);
      if (geo.length >= 8) return geo;
      return [];
    }

    /**
     * Águas de Sarandi — Item COD Produto Unid Quant R$ unit R$ total.
     * Nº 110 vira "11 0 73794"; qtd 20 vira "2 0"; unidade pode ser UNID./ROLO/BARRA/MT.
     */
    function splitSarandiEletricosBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var f = foldCeu(t);
      if (f.indexOf("sarandi") < 0 && f.indexOf("929307") < 0) return [];
      var start = t.search(/Item\s+COD\s+Produto/i);
      if (start < 0) start = t.search(/1\s+77739\b/);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/VALOR TOTAL DO CERTAME/i);
      if (end > 200) region = region.slice(0, end);
      var flat = repairSplitRs(region);
      flat = flat.replace(/\b(UNID|UND|UNIDADE|UN|ROLO|BARRA|METRO|MT|M)\./gi, "$1");
      flat = flat.replace(/(\d{2})\s+(\d)\s+(\d{5})/g, function (_, a, b, cod) {
        var n = parseInt(a, 10) * 10 + parseInt(b, 10);
        if (n >= 100 && n <= 250) return n + " " + cod;
        return a + " " + b + " " + cod;
      });
      var undTok = "UNID|UND|UNIDADE|UN|ROLO|BARRA|METRO|MT|M";
      flat = flat.replace(
        new RegExp("\\b(" + undTok + ")\\b\\s+(\\d{1,3})\\s+(\\d{1,3})\\s+R\\$", "gi"),
        function (w, u, a, b) {
          if (b.length === 1 && b !== "0") return w;
          var n = parseInt(String(a) + String(b), 10);
          if (n >= 10 && n <= 20000) return u + " " + n + " R$";
          return w;
        }
      );
      var pairsS = [];
      String(flat).replace(
        new RegExp(
          "\\b(" +
            undTok +
            ")\\b\\s+(\\d{1,5})\\s+R\\$\\s*" +
            moneyBrRe() +
            "\\s+R\\$\\s*" +
            moneyBrRe(),
          "gi"
        ),
        function (whole, und, qtdRaw, uRaw, tRaw, idx) {
          var qtd = utils.parseBrNum(qtdRaw);
          var vu = utils.parseBrNum(uRaw);
          var vt = utils.parseBrNum(tRaw);
          if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) return whole;
          var rel = Math.abs(qtd * vu - vt) / Math.max(vt, qtd * vu, 1);
          if (rel > 0.08) return whole;
          pairsS.push({
            und: und,
            qtd: qtd,
            vu: vu,
            vt: vt,
            index: idx,
            len: whole.length
          });
          return whole;
        }
      );
      String(flat).replace(
        new RegExp(
          "(\\d{1,5})\\s+R\\$\\s*" + moneyBrRe() + "\\s+R\\$\\s*" + moneyBrRe(),
          "g"
        ),
        function (whole, qtdRaw, uRaw, tRaw, idx) {
          var qtd = utils.parseBrNum(qtdRaw);
          var vu = utils.parseBrNum(uRaw);
          var vt = utils.parseBrNum(tRaw);
          if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) return whole;
          var rel = Math.abs(qtd * vu - vt) / Math.max(vt, qtd * vu, 1);
          if (rel > 0.08) return whole;
          var ov = false;
          var oi;
          for (oi = 0; oi < pairsS.length; oi++) {
            if (idx < pairsS[oi].index + pairsS[oi].len && idx + whole.length > pairsS[oi].index) {
              ov = true;
              break;
            }
          }
          if (ov) return whole;
          pairsS.push({
            und: "UN",
            qtd: qtd,
            vu: vu,
            vt: vt,
            index: idx,
            len: whole.length
          });
          return whole;
        }
      );
      pairsS.sort(function (a, b) {
        return a.index - b.index;
      });
      if (pairsS.length < 8) return [];
      var byItem = {};
      var expected = 1;
      var ps;
      for (ps = 0; ps < pairsS.length; ps++) {
        var prevEndS = ps ? pairsS[ps - 1].index + pairsS[ps - 1].len : 0;
        var chunkS = flat.slice(prevEndS, pairsS[ps].index);
        var itemNo = expected;
        var cod = "";
        var descS = chunkS;
        var lastHead = null;
        String(chunkS).replace(/(\d{1,3})\s+(\d{5})/g, function (w, n, c, idx) {
          lastHead = {
            n: parseInt(n, 10),
            c: c,
            rest: chunkS.slice(idx + w.length),
            idx: idx
          };
          return w;
        });
        if (!lastHead) {
          String(chunkS).replace(/(\d{5})\s+(\d{1,3})/g, function (w, c, n, idx) {
            lastHead = {
              n: parseInt(n, 10),
              c: c,
              rest: chunkS.slice(idx + w.length),
              idx: idx
            };
            return w;
          });
        }
        if (lastHead && lastHead.n >= 1 && lastHead.n <= 250) {
          itemNo = lastHead.n;
          cod = lastHead.c;
          descS = chunkS.slice(0, lastHead.idx) + " " + lastHead.rest;
        }
        descS = String(descS || "")
          .replace(/\bItem\s+COD\s+Produto[^\s]*/gi, " ")
          .replace(/\bImagem\b/gi, " ")
          .replace(/\bUnid\.?\s+Quant\s+(?:Valor\s+Max\.?\s+)*Unit\s+(?:Valor\s+Max\.?\s+)*Total\b/gi, " ")
          .replace(/\bPreg.o Eletr.nico n.?\s*[\d/]+/gi, " ")
          .replace(/\bP[aá]gina\s+\d+\s+de\s+\d+/gi, " ")
          .replace(/\bVALOR TOTAL[^\d]{0,50}/gi, " ")
          .replace(/\bGRUPO\s+\d+[^\d]{0,90}/gi, " ")
          .replace(/\bImagem\b/gi, " ")
          .replace(/\bANEXO I\b/gi, " ")
          .replace(/\bTERMO DE REFER.NCIA\b/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (descS.length > 700) descS = descS.slice(-700).replace(/^\S*\s/, "");
        if (!descS || descS.length < 3) descS = "Item " + itemNo + (cod ? " COD " + cod : "");
        var packedS = packMunicipioRow(
          itemNo,
          pairsS[ps].qtd,
          pairsS[ps].und,
          descS,
          pairsS[ps].vu,
          pairsS[ps].vt
        );
        if (utils.isLinhaProdutoEdital(packedS)) {
          if (!byItem[itemNo]) byItem[itemNo] = packedS;
          expected = itemNo + 1;
        }
      }
      var keysS = Object.keys(byItem)
        .map(function (k) {
          return parseInt(k, 10);
        })
        .sort(function (a, b) {
          return a - b;
        });
      var outS = [];
      var ks;
      for (ks = 0; ks < keysS.length; ks++) outS.push(byItem[keysS[ks]]);
      return outS.length >= 8 ? outS : [];
    }

    /**
     * Tomazina Natal — LOTE N + ITEM/UND/QTD/R$ (páginas 3–9; ignora repetição do TR).
     * Rótulo "LOTE N" cai no meio do lote; item 1 seguinte (ou marca vizinha) troca o lote.
     */
    function splitTomazinaNatalBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var f = foldCeu(t);
      if (f.indexOf("tomazina") < 0) return [];
      var start = t.search(/ITEM\s+UND\s+QTD\s+DESCRI/i);
      if (start < 0) start = t.search(/LOTE\s*1\s+\d+\s+metros/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/TOTAL DOS LOTES/i);
      if (end > 80) region = region.slice(0, end);
      region = region.replace(
        /PREFEITURA MUNICIPAL DE TOMAZINA[\s\S]{0,280}?3563-1133/gi,
        "\n"
      );
      var flat = repairSplitRs(region);
      var loteMarks = [];
      String(flat).replace(/LOTE\s+(\d+)/gi, function (w, n, idx) {
        var num = parseInt(n, 10);
        if (num >= 1 && num <= 40) loteMarks.push({ n: num, idx: idx });
        return w;
      });
      var undWord =
        "metros|und|unid|pe[cç]as|pe[cç]a|conjuntos|conjunto|gal[aã]o|galao|rolos|rolo|servi[cç]o|horas|hrs|hora|dia";
      var heads = [];
      String(flat).replace(
        /\b12\s+(\d{1,5})\s+horas\s+horas\b/gi,
        function (w, q, idx) {
          heads.push({
            itemNo: 1,
            loteHint: 12,
            qtd: utils.parseBrNum(q),
            und: "HORA",
            idx: idx,
            len: w.length
          });
          return w;
        }
      );
      String(flat).replace(
        /\b(\d{1,2})\s+DIA\s+(\d{1,5})\s+DIAS\b/gi,
        function (w, item, q, idx) {
          heads.push({
            itemNo: parseInt(item, 10),
            loteHint: 0,
            qtd: utils.parseBrNum(q),
            und: "DIA",
            idx: idx,
            len: w.length
          });
          return w;
        }
      );
      String(flat).replace(
        new RegExp(
          "\\b(\\d{1,2})\\s+(" + undWord + ")\\s+(\\d{1,5})\\b",
          "gi"
        ),
        function (w, item, und, q, idx) {
          heads.push({
            itemNo: parseInt(item, 10),
            loteHint: 0,
            qtd: utils.parseBrNum(q),
            und: und,
            idx: idx,
            len: w.length
          });
          return w;
        }
      );
      String(flat).replace(
        /\b(\d{1,2})\s+(\d{1,5})\s+(servi[cç]o|horas|hrs)\b/gi,
        function (w, item, q, und, idx) {
          heads.push({
            itemNo: parseInt(item, 10),
            loteHint: 0,
            qtd: utils.parseBrNum(q),
            und: und,
            idx: idx,
            len: w.length
          });
          return w;
        }
      );
      String(flat).replace(
        /\b(\d{1,2})\s+(\d{1,5})\s+HRS\s+horas\b/gi,
        function (w, item, q, idx) {
          heads.push({
            itemNo: parseInt(item, 10),
            loteHint: 0,
            qtd: utils.parseBrNum(q),
            und: "HORA",
            idx: idx,
            len: w.length
          });
          return w;
        }
      );
      heads.sort(function (a, b) {
        return a.idx - b.idx;
      });
      var uniq = [];
      var hi;
      for (hi = 0; hi < heads.length; hi++) {
        var prevH = uniq[uniq.length - 1];
        if (prevH && heads[hi].idx < prevH.idx + prevH.len) continue;
        if (heads[hi].itemNo < 1 || heads[hi].itemNo > 20) continue;
        if (!(heads[hi].qtd > 0)) continue;
        uniq.push(heads[hi]);
      }
      heads = uniq;
      if (heads.length < 4) return [];

      function nearbyLote(idx) {
        var best = 0;
        var bm;
        for (bm = 0; bm < loteMarks.length; bm++) {
          var d = loteMarks[bm].idx - idx;
          if (d >= -90 && d <= 50) best = loteMarks[bm].n;
        }
        return best;
      }

      function nextLoteAfter(idx) {
        var bm;
        for (bm = 0; bm < loteMarks.length; bm++) {
          if (loteMarks[bm].idx >= idx) return loteMarks[bm].n;
        }
        return 0;
      }

      function pricesAfter(from, to, qtd) {
        var slice = flat.slice(from, to);
        function almost(a, b) {
          return Math.abs(a - b) / Math.max(a, b, 1) <= 0.08;
        }
        function pickPair(list) {
          var i;
          var j;
          for (i = 0; i < list.length; i++) {
            for (j = i + 1; j < list.length; j++) {
              var a = list[i].n;
              var b = list[j].n;
              if (!(a > 0) || b < a) continue;
              if (almost(qtd * a, b)) return { vu: a, vt: b };
            }
          }
          return null;
        }
        return (
          pickPair(collectBrMoney(slice, true)) ||
          pickPair(collectBrMoney(slice, false)) || { vu: 0, vt: 0 }
        );
      }

      var outT = [];
      var curLote = 1;
      var prevItemNo = 0;
      for (hi = 0; hi < heads.length; hi++) {
        var h = heads[hi];
        var nextIdx = hi + 1 < heads.length ? heads[hi + 1].idx : flat.length;
        var pr = pricesAfter(h.idx, nextIdx, h.qtd);
        var vu = pr.vu;
        var vt = pr.vt;
        var qtd = h.qtd;
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) continue;
        var loteNo = h.loteHint || nearbyLote(h.idx);
        if (!loteNo) {
          if (h.itemNo === 1 && prevItemNo > 1) loteNo = curLote + 1;
          else if (h.itemNo === 1 && prevItemNo === 1) loteNo = nextLoteAfter(h.idx) || curLote + 1;
          else loteNo = curLote;
        }
        curLote = loteNo;
        prevItemNo = h.itemNo;
        var desc = flat.slice(h.idx + h.len, Math.min(nextIdx, h.idx + h.len + 900));
        var headJunkPat =
          "\\b\\d{1,2}\\s+(metros|und|unid|pe[cç]as|pe[cç]a|conjuntos|conjunto|gal[aã]o|galao|rolos|rolo|servi[cç]o|horas|hrs|hora|dia)\\s+\\d{1,5}\\b";
        function stripTomazinaDesc(s) {
          return String(s || "")
            .replace(/R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}/g, " ")
            .replace(/LOTE\s+\d+/gi, " ")
            .replace(/ITEM\s+UND\s+QTD\s+DESCRI[^\s]*/gi, " ")
            .replace(/ITEM\s+QUANT\.?\s+UND\s+PRODUTO/gi, " ")
            .replace(/PRE.O UNT/gi, " ")
            .replace(/PRE.O TOTAL/gi, " ")
            .replace(/\bPRE[CÇ]O\b/gi, " ")
            .replace(new RegExp(headJunkPat, "gi"), " ")
            .replace(/\s+/g, " ")
            .trim();
        }
        desc = stripTomazinaDesc(desc);
        var beforeD = stripTomazinaDesc(flat.slice(Math.max(0, h.idx - 220), h.idx));
        if (beforeD.length > 160) beforeD = beforeD.slice(-160).replace(/^\S*\s/, "");
        desc = (beforeD + " " + desc).replace(/\s+/g, " ").trim();
        if (desc.length > 700) desc = desc.slice(0, 700).replace(/\s+\S*$/, "");
        if (!desc || desc.length < 3) desc = "Lote " + loteNo + " item " + h.itemNo;
        var packedT = packMunicipioRow(
          loteNo + "." + h.itemNo,
          qtd,
          h.und,
          desc,
          vu,
          vt
        );
        if (utils.isLinhaProdutoEdital(packedT)) outT.push(packedT);
      }
      return outT.length >= 4 ? outT : [];
    }

    /**
     * Marquinho/PR — Termo de Referência PNCP:
     * ITEM | DESCRIÇÃO | UN | QTDE | VALOR UNITÁRIO | VALOR TOTAL
     * Nº 001–015 cai no meio da descrição; 14 e 15 vão para a página seguinte.
     * Sem classe unicode no regex (ofuscador).
     */
    function splitMarquinhoNatalBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var f = foldCeu(t);
      if (f.indexOf(" marquinho") < 0 && f.indexOf("marquinho/") < 0 && f.indexOf("descricao do item") < 0) {
        return [];
      }
      var start = t.search(/ITEM\s+DESCRI[CÇ][AÃ]O DO ITEM/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(
        /Os bens objeto desta contrata[cç][aã]o|1\.2\.\s*Os bens objeto|n[aã]o se enquadra como bem de luxo/i
      );
      if (end > 80) region = region.slice(0, end);
      var flat = String(region || "")
        .replace(/(\d+,\d{2})\s+(\d{1,3})\s+(\d{3}),(\d{2})/g, "$1 $2.$3,$4")
        .replace(/\s+/g, " ")
        .trim();
      flat = flat
        .replace(/UNIDADE\s+VALOR\s+VALOR/gi, " ")
        .replace(/ITEM\s+DESCRI[CÇ][AÃ]O DO ITEM(?:\s+DE)?\s+QTDE\s+UNIT[AÁ]RIO\s+TOTAL/gi, " ")
        .replace(/\bUNIDADE DE MEDIDA\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      var re = new RegExp("\\bUN\\b\\s+(\\d{1,4})\\s+" + moneyBrRe() + "\\s+" + moneyBrRe(), "gi");
      var anchors = [];
      var am;
      while ((am = re.exec(flat)) !== null) {
        var qtd = utils.parseBrNum(am[1]);
        var vu = utils.parseBrNum(am[2]);
        var vt = utils.parseBrNum(am[3]);
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) continue;
        var rel = Math.abs(qtd * vu - vt) / Math.max(vt, qtd * vu, 1);
        if (rel > 0.08) continue;
        anchors.push({
          qtd: qtd,
          vu: vu,
          vt: vt,
          index: am.index,
          end: am.index + am[0].length
        });
      }
      if (anchors.length < 4) return [];

      function lastItemAt(before, expected) {
        var best = null;
        var reN = new RegExp("\\b0*" + expected + "\\b", "g");
        var sm;
        while ((sm = reN.exec(before)) !== null) {
          best = { n: expected, at: sm.index, len: sm[0].length };
        }
        if (best) return best;
        var last = null;
        String(before).replace(/\b(0[0-4]\d|[1-9]\d?)\b/g, function (w, raw, idx) {
          var n = parseInt(raw, 10);
          if (n >= 1 && n <= 40) last = { n: n, at: idx, len: w.length };
          return w;
        });
        return last;
      }

      function takeTail(s) {
        s = String(s || "").replace(/\s+/g, " ").trim();
        if (!s) return { tail: "", rest: "" };
        var m = s.match(/^(.{1,120}?\.)\s+([A-Z][\s\S]+)$/);
        if (m && m[1].length <= 90) {
          return { tail: m[1], rest: m[2] };
        }
        return { tail: s, rest: "" };
      }

      var byItem = {};
      var expected = 1;
      var prevTail = "";
      var a;
      for (a = 0; a < anchors.length; a++) {
        var prevEnd = a ? anchors[a - 1].end : 0;
        var before = flat.slice(prevEnd, anchors[a].index);
        if (prevTail) {
          var t0 = before.replace(/^\s+/, "");
          if (t0.indexOf(prevTail) === 0) {
            before = t0.slice(prevTail.length);
          }
        }
        var hit = lastItemAt(before, expected);
        if (!hit) continue;
        var desc = before.slice(0, hit.at) + " " + before.slice(hit.at + hit.len);
        var after =
          a + 1 < anchors.length
            ? flat.slice(anchors[a].end, anchors[a + 1].index)
            : flat.slice(anchors[a].end);
        var parts = takeTail(after);
        prevTail = parts.tail || "";
        desc = (desc + " " + parts.tail).replace(/\s+/g, " ").trim();
        desc = desc
          .replace(/^(?:UNIDADE|VALOR|ITEM|DESCRI[CÇ][AÃ]O|QTDE|UNIT[AÁ]RIO|TOTAL|MEDIDA)\s+/gi, "")
          .replace(/\s+/g, " ")
          .trim();
        if (desc.length < 3) desc = "Item " + hit.n;
        if (desc.length > 280) desc = desc.slice(0, 280).replace(/\s+\S*$/, "");
        var packed = packMunicipioRow(hit.n, anchors[a].qtd, "UN", desc, anchors[a].vu, anchors[a].vt);
        if (utils.isLinhaProdutoEdital(packed)) {
          byItem[hit.n] = packed;
          expected = hit.n + 1;
        }
      }
      var keys = Object.keys(byItem)
        .map(function (k) {
          return parseInt(k, 10);
        })
        .sort(function (a, b) {
          return a - b;
        });
      var outM = [];
      for (a = 0; a < keys.length; a++) outM.push(byItem[keys[a]]);
      return outM.length >= 4 ? outM : [];
    }

    /**
     * Terra Roxa / Comprasnet — CATMAT + Unidade/Metro + qtd + R$ unitário/total.
     * Tabela do objeto (págs. 1–15); itens 42/45/46/54/58 vêm com centavos partidos (23.995,0).
     * Sem classe unicode no regex.
     */
    function splitTerraRoxaNatalBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var f = foldCeu(t);
      if (f.indexOf("terra roxa") < 0 && f.indexOf("987921") < 0) return [];
      var start = t.search(/ITEM\s+QUANT\.?\s+CATMAT/i);
      if (start < 0) start = t.search(/CATMAT[\s\S]{0,80}DESCRI[CÇ][AÃ]O DO OBJETO/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(
        /OBS:\s*Havendo qualquer discord[aâ]ncia|TOTAL\s+1\.084\.639,93|2\s+VALOR M[AÁ]XIMO DA LICITA/i
      );
      if (end > 200) region = region.slice(0, end);
      var flat = String(region || "")
        .replace(/Un\s+idade/gi, "Unidade")
        .replace(/(\d{1,3})\.00(\s+R\$\s*R\$[\s\S]{0,160}?)\b0\s+(0,\d{2})/g, "$1.000$2$3")
        .replace(/(\d{1,3}(?:\.\d{3})*),(\d)\s+(\d)(?=\s|$)/g, "$1,$2$3")
        .replace(/(\d{1,3}(?:\.\d{3})+),(\d)(?!\d)/g, "$1,$20")
        .replace(/\s+/g, " ")
        .trim();

      function almost(a, b) {
        return Math.abs(a - b) / Math.max(a, b, 1) <= 0.05;
      }
      var moneyRe = /\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,6},\d{2}/g;
      var nums = [];
      var pm;
      while ((pm = moneyRe.exec(flat)) !== null) {
        var afterM = flat.slice(pm.index + pm[0].length, pm.index + pm[0].length + 10);
        var n = utils.parseBrNum(pm[0]);
        if (!(n > 0)) continue;
        if (/^\s*(mm|cm|kg|w)\b/i.test(afterM)) continue;
        if (/^\s*m\b/i.test(afterM) && !/^\s*metros?\b/i.test(afterM)) continue;
        if (/^\s*metros?\b/i.test(afterM) && n < 80) continue;
        if (/^\s*x\b/i.test(afterM) && n < 80) continue;
        if (/^\s*\/\s*\d/.test(afterM)) continue;
        if (/^\s*kV\b/i.test(afterM)) continue;
        nums.push({ n: n, raw: pm[0], idx: pm.index, len: pm[0].length });
      }
      var used = {};
      var pairs = [];
      var i;
      for (i = 0; i < nums.length - 1; i++) {
        if (used[i]) continue;
        var vuN = nums[i];
        var vtN = nums[i + 1];
        var gap = vtN.idx - (vuN.idx + vuN.len);
        if (gap > 90) continue;
        if (vtN.n + 0.02 < vuN.n) continue;
        var qtd = Math.round(vtN.n / vuN.n);
        if (!(almost(qtd * vuN.n, vtN.n) && qtd >= 1 && qtd <= 400000)) continue;
        var before = flat.slice(Math.max(0, vuN.idx - 140), vuN.idx);
        var hasUnd = /\b(Metros?|Unidade)\b/i.test(before);
        var qtdTok = String(qtd);
        var qtdBr = qtd.toLocaleString("pt-BR");
        var qtdNear =
          before.indexOf(qtdTok) >= 0 ||
          before.indexOf(qtdBr) >= 0 ||
          (qtd === 2000 && before.indexOf("2.000") >= 0) ||
          (qtd === 1000 && before.indexOf("1.000") >= 0) ||
          (qtd === 3000 && before.indexOf("3.000") >= 0) ||
          (qtd === 7000 && before.indexOf("7.000") >= 0) ||
          (qtd === 300000 && before.indexOf("300.000") >= 0) ||
          (qtd === 100000 && before.indexOf("100.000") >= 0);
        if (!qtdNear && !hasUnd) continue;
        used[i] = 1;
        used[i + 1] = 1;
        pairs.push({ qtd: qtd, vu: vuN.n, vt: vtN.n, idx: vuN.idx, end: vtN.idx + vtN.len });
      }
      if (pairs.length < 20) return [];

      function nearbyUnd(before) {
        var last = "UN";
        String(before || "").replace(/\b(Metros?|Unidade)\b/gi, function (w) {
          last = /^metro/i.test(w) ? "METRO" : "UN";
          return w;
        });
        return last;
      }
      function nearbyItem(before, expected) {
        var win = String(before || "");
        var reN = new RegExp("\\b" + expected + "\\b", "g");
        if (reN.test(win)) return expected;
        var mHead = win.match(/(\d{1,2})\s+(\d{4,6})\s+(Unidade|Metros?)\s*$/i);
        if (mHead) {
          var nHead = parseInt(mHead[1], 10);
          if (nHead >= 1 && nHead <= 80) return nHead;
        }
        var last = 0;
        win.replace(/\b(\d{1,2})\b/g, function (w, raw, idx) {
          var n = parseInt(raw, 10);
          if (!(n >= 1 && n <= 80)) return w;
          var prefix = win.slice(Math.max(0, idx - 18), idx);
          if (/\b(Unidade|Metros?)\s+$/i.test(prefix)) return w;
          last = n;
          return w;
        });
        return last || expected;
      }
      function titleOf(before) {
        var d = String(before || "");
        var namedRe =
          /AQUISI[CÇ][AÃ]O|LOCA[CÇ][AÃ]O|Aquisi[cç][aã]o|Loca[cç][aã]o|Cabo el[eé]trico|Rel[eé] |Disjuntor |Quadro |Fita |Fonte |Abra[cç]adeira |Escada |Pisca |Mangueira |M[aá]quina |Bola |Tubo |Gorro |Fest[aã]o |Grama /gi;
        var namedAt = -1;
        var nm;
        while ((nm = namedRe.exec(d)) !== null) namedAt = nm.index;
        if (namedAt >= 0) d = d.slice(namedAt);
        d = d
          .replace(/AQUISI[CÇ][AÃ]ODE/gi, "AQUISIÇÃO DE")
          .replace(/\bR\$/g, " ")
          .replace(/\b(Metros?|Unidade|CATMAT|ITEM|QUANT\.?|MEDIDA|VALOR|TOTAL|UNIT[AÁ]RIO)\b/gi, " ")
          .replace(/\b\d{5,6}\b/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        d = d.replace(/\s+\d{1,3}(?:\.\d{3})*\s*$/, "").trim();
        var colon = d.search(/:\s/);
        if (colon >= 12 && colon <= 160) d = d.slice(0, colon);
        if (d.length > 220) d = d.slice(0, 220).replace(/\s+\S*$/, "");
        return d;
      }

      var byItem = {};
      var expected = 1;
      for (i = 0; i < pairs.length; i++) {
        var prevEnd = i ? pairs[i - 1].end : 0;
        var chunk = flat.slice(prevEnd, pairs[i].idx);
        var itemNo = nearbyItem(chunk.slice(-180), expected);
        if (!(itemNo >= 1 && itemNo <= 80)) itemNo = expected;
        if (itemNo < expected - 1 || itemNo > expected + 3) itemNo = expected;
        var und = nearbyUnd(chunk.slice(-180));
        var desc = titleOf(chunk);
        if (!desc || desc.length < 4) desc = "Item " + itemNo;
        var packed = packMunicipioRow(itemNo, pairs[i].qtd, und, desc, pairs[i].vu, pairs[i].vt);
        if (!utils.isLinhaProdutoEdital(packed)) continue;
        if (!byItem[itemNo]) {
          byItem[itemNo] = packed;
          expected = itemNo + 1;
        }
      }
      var keys = Object.keys(byItem)
        .map(function (k) {
          return parseInt(k, 10);
        })
        .sort(function (a, b) {
          return a - b;
        });
      var outT = [];
      for (i = 0; i < keys.length; i++) outT.push(byItem[keys[i]]);
      return outT.length >= 20 ? outT : [];
    }

    function splitSaoJosePinhaisBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var start = t.search(/ANEXO\s+II\s+OR[CÇ]AMENTO DA ADMINISTRA[CÇ][AÃ]O/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/VALOR TOTAL DA LICITA[CÇ][AÃ]O/i);
      if (end > 100) region = region.slice(0, end);
      var lines = [];
      region.split("\n").forEach(function (raw) {
        var s = limparLinhaMunicipio(raw);
        if (s) lines.push(s);
      });
      var money = "([0-9]{1,3}(?:\\.[0-9]{3})*,[0-9]{2}|[0-9]+,[0-9]{2})";
      var rows = [];
      var expected = 1;
      for (var i = 0; i < lines.length; i++) {
        var row = new RegExp(
          "(?:^|\\s)" +
            expected +
            "\\s+(.*?)\\s*(\\d{1,4})\\s+" +
            money +
            "\\s+" +
            money,
          "i"
        );
        var m = row.exec(repairMunicipalMoney(lines[i]));
        if (!m) continue;
        var qtd = utils.parseBrNum(m[2]);
        var vu = utils.parseBrNum(m[3]);
        var vt = utils.parseBrNum(m[4]);
        var rel = Math.abs(qtd * vu - vt) / Math.max(vt, 1);
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0) || rel > 0.025) continue;
        rows.push({
          line: i,
          item: expected,
          qtd: qtd,
          und: "UN",
          vu: vu,
          vt: vt,
          inline: m[1]
        });
        expected++;
      }
      if (rows.length < 2) return [];

      var descs = montarDescricoesMunicipio(lines, rows, corteCodigoProduto, true);
      var out = [];
      for (var r = 0; r < rows.length; r++) {
        var packed = packMunicipioRow(
          rows[r].item,
          rows[r].qtd,
          rows[r].und,
          cleanMunicipalDescription(descs[r], 1200),
          rows[r].vu,
          rows[r].vt
        );
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Ibaiti / BLL — Termo de Referência por lote (Lote: N - Lote 00N).
     * Cada lote reinicia o item em 1; a captura junta na sequência 1, 2, 3…
     * Sem classe unicode no regex.
     */
    function splitIbaitiLoteBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var f = foldCeu(t);
      if (f.indexOf("ibaiti") < 0 && f.indexOf("77008068") < 0) return [];
      var start = t.search(/Lote:\s*1\s*-\s*Lote\s*001/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(
        /3\.2\s*-\s*O objeto desta contrata|n[aã]o se enquadra como sendo de bem de luxo/i
      );
      if (end > 80) region = region.slice(0, end);

      function limparCabecalhoIbaiti(s) {
        return String(s || "")
          .replace(/Pra[cç]a dos Tr[eê]s Poderes[\s\S]{0,180}?ibaiti\.pr\.gov\.br/gi, " ")
          .replace(/SECRETARIA MUNICIPAL DE ADMINISTRA[CÇ][AÃ]O(?:\s*[–-]\s*SEMAD)?/gi, " ")
          .replace(/Departamento de Licita[cç][aã]o e Contratos/gi, " ")
          .replace(/\bIbaiti\s*[–-]\s*Paran[aá]/gi, " ")
          .replace(/\s*-\s*\d{1,3}\s*-\s*/g, " ");
      }

      var stripped = limparCabecalhoIbaiti(region)
        .replace(
          /Item\s+C[oó]digo do Nome do produto\s+Quant\.\s+Unid\.\s+Pre[cç]o\s+Pre[cç]o m[aá]ximo/gi,
          " "
        )
        .replace(/\bproduto\s+m[aá]ximo\s+total\b/gi, " ")
        .replace(/\bTOTAL\s+\d{1,3}(?:\.\d{3})*,\d{2}/gi, " ")
        .replace(/\bP[^\w\s]\s+(?=\d{1,3}(?:\.\d{3})*,\d{2})/g, "PECA ");

      var flat = stripped.replace(/\s+/g, " ").trim();
      if (!flat) return [];

      var lotes = [];
      var lm;
      var reLote = /Lote:\s*(\d+)\s*-\s*Lote\s*\d+/gi;
      while ((lm = reLote.exec(flat)) !== null) {
        lotes.push({ n: parseInt(lm[1], 10), idx: lm.index });
      }
      if (!lotes.length) return [];

      function loteAt(idx) {
        var best = lotes[0].n;
        var i;
        for (i = 0; i < lotes.length; i++) {
          if (lotes[i].idx <= idx) best = lotes[i].n;
        }
        return best;
      }

      var money = moneyBrRe();
      var undAlt = "UNID|UND|UNI|UN|MTS|KIT|PECA|PC|P[CÇ]";
      var reRow = new RegExp(
        "\\b(\\d{1,2})\\s+(\\d{3,6})\\s+(.+?)\\s+" +
          money +
          "\\s+(" +
          undAlt +
          ")\\s+" +
          money +
          "\\s+" +
          money,
        "gi"
      );
      var hits = [];
      var am;
      while ((am = reRow.exec(flat)) !== null) {
        var itemNo = parseInt(am[1], 10);
        var title = String(am[3] || "").replace(/\s+/g, " ").trim();
        var qtd = utils.parseBrNum(am[4]);
        var und = String(am[5] || "UN");
        var vu = utils.parseBrNum(am[6]);
        var vt = utils.parseBrNum(am[7]);
        if (!(itemNo >= 1 && itemNo <= 40)) continue;
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) continue;
        if (/Lote:/i.test(title) || /C[oó]digo do Nome/i.test(title)) continue;
        if (title.length < 3) continue;
        var rel = Math.abs(qtd * vu - vt) / Math.max(vt, qtd * vu, 1);
        if (rel > 0.08) continue;
        hits.push({
          itemNo: itemNo,
          title: title,
          qtd: qtd,
          und: und,
          vu: vu,
          vt: vt,
          index: am.index,
          end: am.index + am[0].length
        });
      }
      if (hits.length < 6) return [];

      var seen = {};
      var seq = 0;
      var out = [];
      var h;
      for (h = 0; h < hits.length; h++) {
        var loteN = loteAt(hits[h].index);
        var key = loteN + ":" + hits[h].itemNo;
        if (seen[key]) continue;
        seen[key] = 1;
        seq += 1;
        var after = flat.slice(
          hits[h].end,
          h + 1 < hits.length ? hits[h + 1].index : hits[h].end + 240
        );
        after = limparCabecalhoIbaiti(after)
          .replace(/Lote:\s*\d+\s*-\s*Lote[\s\S]*$/i, " ")
          .replace(/\s+/g, " ")
          .trim();
        var spec = after.replace(/\b\d{1,2}\s+\d{3,6}\b[\s\S]*$/, "").replace(/\s+/g, " ").trim();
        if (spec.length > 220) spec = spec.slice(0, 220);
        var desc = hits[h].title;
        var df = foldCeu(desc);
        var sf = foldCeu(spec);
        if (spec.length > 3 && df.indexOf(sf) < 0) {
          desc = (desc + " " + spec).replace(/\s+/g, " ").trim();
        }
        desc = "Lote " + loteN + ": " + cleanMunicipalDescription(desc, 420);
        var packed = packMunicipioRow(
          seq,
          hits[h].qtd,
          hits[h].und,
          desc,
          hits[h].vu,
          hits[h].vt
        );
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      if (out.length < 6) return [];
      return out;
    }

    /**
     * Cornélio Procópio — TR "Lote Item Qt. Un DESCRIÇÃO DOS SERVIÇOS UNIT. TOTAL":
     *   01 01 9 UN conexão direta… 25.480,00 229.320,00
     * A descrição fica acima e abaixo da linha numérica, até "TOTAL DO LOTE N" / "Lote 0N".
     * Sem classe unicode no regex (só escapes \u).
     */
    function splitCornelioLoteBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      var f = foldCeu(t);
      if (f.indexOf("cornelio procopio") < 0) return [];
      var start = t.search(/Lote\s+Item\s+Qt\.?\s+Un\s+DESCRI/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/\n\s*3\.3\.?\s*O valor total estimado|\n\s*4\.\s*Entrega/i);
      if (end > 80) region = region.slice(0, end);

      var lines = region.split("\n");
      var money = moneyBrRe();
      var reRow = new RegExp(
        "^\\s*(\\d{1,3})\\s+(\\d{1,3})\\s+(\\d{1,5})\\s+(UN|UND|UNID|SERV\\.?|SERVICO|KIT|CJ|PC|PAR|M|M2|MT)\\s*(.*?)\\s*" +
          money +
          "\\s+" +
          money +
          "\\s*$",
        "i"
      );
      var reStop = /^\s*(?:TOTAL\s+DO\s+LOTE\s+\d+|Lote\s+0*\d+)\s+\d{1,3}(?:\.\d{3})*,\d{2}\s*$/i;
      var reJunk = /^\s*(?:=====\s*PAGE|P[aá]gina\s+\d+\s+de\s+\d+|Rua\s+Rio\s+de\s+Janeiro|Fone:|\/?\s*\S+@\S+\s*$|UNIT\.\s*TOTAL|R\$\s+R\$|Lote\s+Item\s+Qt)/i;

      var blocks = [];
      var cur = { pre: [], row: null, post: [] };
      for (var i = 0; i < lines.length; i++) {
        var ln = String(lines[i] || "").replace(/[\uF000-\uF8FF]/g, " ").replace(/\s+/g, " ").trim();
        if (!ln || reJunk.test(ln)) continue;
        if (reStop.test(ln)) {
          if (cur.row) blocks.push(cur);
          cur = { pre: [], row: null, post: [] };
          continue;
        }
        var m = reRow.exec(ln);
        if (m && !cur.row) {
          cur.row = m;
          continue;
        }
        if (m && cur.row) {
          blocks.push(cur);
          cur = { pre: [], row: m, post: [] };
          continue;
        }
        (cur.row ? cur.post : cur.pre).push(ln);
      }
      if (cur.row) blocks.push(cur);
      if (blocks.length < 2) return [];

      var out = [];
      for (var b = 0; b < blocks.length; b++) {
        var r = blocks[b].row;
        var qtd = parseInt(r[3], 10);
        var vu = utils.parseBrNum(r[6]);
        var vt = utils.parseBrNum(r[7]);
        if (!(qtd > 0) || !(vu > 0) || !(vt > 0)) continue;
        if (Math.abs(qtd * vu - vt) / Math.max(vt, 1) > 0.02) continue;
        var und = String(r[4] || "UN").toUpperCase().replace(/\.$/, "");
        if (und === "SERV" || und === "SERVICO") und = "SERVIÇO";
        var parts = blocks[b].pre.concat(r[5] ? [r[5]] : [], blocks[b].post);
        var desc = cleanMunicipalDescription(parts.join(" ").replace(/\s+,/g, ","), 1400);
        var packed = packMunicipioRow(parseInt(r[2], 10), qtd, und, desc, vu, vt);
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Pato Branco — TR "Item Qtde Und Descrição Valor Valor Total":
     *   1 1,00 Sv. 29.378,0000 29.378,00
     * Descrição centralizada em volta da linha numérica, sem separador entre itens:
     * cada intervalo entre duas linhas numéricas é cortado de preferência após "." + maiúscula,
     * escolhendo o conjunto de cortes que deixa cada linha numérica mais centralizada.
     */
    function splitPatoBrancoTrBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (foldCeu(t).indexOf("pato branco") < 0) return [];
      var start = t.search(/Item\s+Qtde\s+Und\s+Descri/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/\n\s*Valor\s+Total\s+R\$/i);
      if (end > 80) region = region.slice(0, end);

      var money = moneyBrRe();
      var reRow = new RegExp(
        "^(\\d{1,4})\\s+(\\d{1,6}(?:\\.\\d{3})*,\\d{2})\\s+(Un\\.?|Und\\.?|Rol|Rolo|Sv\\.?|M\\.?|M2|Kg|Cx|Pc|Pct|Par|Kit|Jg|Cj)\\s+(?:(.*?)\\s+)?(\\d{1,3}(?:\\.\\d{3})*,\\d{2,4})\\s+" +
          money +
          "\\s*$",
        "i"
      );
      var reJunk = /^(?:=====\s*PAGE|Item\s+Qtde\s+Und|Rua\s+Caramuru|Assinado\s+por|\(46\)|Fone|P[aá]gina\s+\d+|www\.)/i;

      var lines = region.split("\n");
      var rows = [];
      var rowPage = [];
      var gaps = [[]];
      var page = 0;
      var inJunk = false;
      for (var i = 1; i < lines.length; i++) {
        var ln = String(lines[i] || "").replace(/\s+/g, " ").trim();
        if (!ln) continue;
        if (reJunk.test(ln)) {
          if (!inJunk) page++;
          inJunk = true;
          continue;
        }
        inJunk = false;
        var m = reRow.exec(ln);
        if (m) {
          rows.push(m);
          rowPage.push(page);
          gaps.push([]);
        } else {
          gaps[gaps.length - 1].push({ t: ln, p: page });
        }
      }
      if (rows.length < 10) return [];

      function startsUpper(s) {
        var c0 = String(s || "").charAt(0);
        return c0 !== c0.toLowerCase();
      }
      function txt(arr) {
        return arr.map(function (x) {
          return x.t;
        });
      }
      function countOnPage(arr, from, to, pg) {
        var n = 0;
        for (var a = from; a < to; a++) if (arr[a].p === pg) n++;
        return n;
      }
      /**
       * Cortes possíveis no intervalo k (entre as linhas numéricas k-1 e k), com penalidade:
       * após "." seguido de maiúscula = 0; só maiúscula = 2; qualquer = 6.
       */
      function candidates(k) {
        var g = gaps[k];
        var prevInline = rows[k - 1][4] || "";
        var nextInline = rows[k][4] || "";
        var out = [];
        for (var b = 0; b <= g.length; b++) {
          var before = b === 0 ? prevInline : g[b - 1].t;
          var at = b === g.length ? nextInline : g[b].t;
          var pen = 6;
          if (before && at && startsUpper(at)) {
            if (/\.\s*$/.test(before)) pen = 0;
            else if (!/,\s*$/.test(before)) pen = 2;
          }
          if (pen < 6 || (b > 0 && b < g.length)) out.push({ s: b, pen: pen });
        }
        if (!out.length) out.push({ s: Math.ceil(g.length / 2), pen: 6 });
        return out;
      }

      /* A linha numérica fica centralizada na própria célula (contando só a mesma página):
         escolhe os cortes que minimizam a soma |acima − abaixo| de todos os itens. */
      var nGaps = rows.length;
      var cands = [null];
      for (var k = 1; k < nGaps; k++) cands.push(candidates(k));
      function itemCost(r, sPre, sPost) {
        var gp = gaps[r];
        var gn = gaps[r + 1];
        var above = countOnPage(gp, r === 0 ? 0 : sPre, gp.length, rowPage[r]);
        var below = countOnPage(gn, 0, r === rows.length - 1 ? gn.length : sPost, rowPage[r]);
        return Math.abs(above - below);
      }
      var best = [];
      var back = [];
      for (var g1 = 1; g1 < nGaps; g1++) {
        best.push([]);
        back.push([]);
        var cs = cands[g1];
        for (var c = 0; c < cs.length; c++) {
          var bestV = Infinity;
          var bestP = -1;
          if (g1 === 1) {
            bestV = itemCost(0, 0, cs[c].s);
          } else {
            var ps = cands[g1 - 1];
            for (var q = 0; q < ps.length; q++) {
              var v = best[g1 - 2][q] + itemCost(g1 - 1, ps[q].s, cs[c].s);
              if (v < bestV) {
                bestV = v;
                bestP = q;
              }
            }
          }
          best[g1 - 1].push(bestV + cs[c].pen);
          back[g1 - 1].push(bestP);
        }
      }
      var splits = [];
      var lastG = nGaps - 1;
      var lastCs = cands[lastG];
      var pick = -1;
      var pickV = Infinity;
      for (var z = 0; z < lastCs.length; z++) {
        var tot = best[lastG - 1][z] + itemCost(rows.length - 1, lastCs[z].s, 0);
        if (tot < pickV) {
          pickV = tot;
          pick = z;
        }
      }
      for (var gb = lastG; gb >= 1; gb--) {
        splits[gb] = cands[gb][pick].s;
        pick = back[gb - 1][pick];
      }

      var pre = [txt(gaps[0])];
      var post = [];
      for (var kk = 1; kk < nGaps; kk++) {
        post.push(txt(gaps[kk].slice(0, splits[kk])));
        pre.push(txt(gaps[kk].slice(splits[kk])));
      }
      post.push(txt(gaps[nGaps]));

      var out = [];
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        var qtd = utils.parseBrNum(row[2]);
        var vu = utils.parseBrNum(row[5]);
        var vt = utils.parseBrNum(row[6]);
        if (!(qtd > 0) || !(vt > 0)) continue;
        var u = String(row[3] || "").toUpperCase().replace(/\.$/, "");
        var und = u === "SV" ? "SERVIÇO" : u === "ROL" ? "ROLO" : u === "UND" ? "UN" : u;
        var parts = (pre[r] || []).concat(row[4] ? [row[4]] : [], post[r] || []);
        var desc = cleanMunicipalDescription(parts.join(" "), 1400);
        var packed = packMunicipioRow(parseInt(row[1], 10), qtd, und, desc, vu, vt);
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Clevelândia — "ITEM DESCRIÇÃO QTDE UND VALOR UNITÁRIO TOTAL":
     *   ...40cm comprimento, 5m + 1 metro de cabo de 30 UN 288,96 8.668,80
     *   2
     * A linha "QTDE UND VU VT" fica no meio da descrição; o nº do item vem no início
     * dessa linha ou na linha seguinte. Cada item novo começa na última linha com
     * maiúscula antes da próxima linha de preço.
     */
    function splitClevelandiaBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (foldCeu(t).indexOf("clevelandia") < 0) return [];
      var start = t.search(/ITEM\s+DESCRI\S*\s+QTDE\s+UND\s+VALOR/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/\n\s*2\.2\s/);
      if (end > 80) region = region.slice(0, end);

      var money = moneyBrRe();
      var reRow = new RegExp(
        "^(.*?)\\s*(\\d{1,6}(?:\\.\\d{3})*)\\s+(UN|UND|ROL|ROLO|PC|PCT|CX|KIT|M|MT|JG|PAR|CJ)\\s+(" +
          money +
          ")\\s+(" +
          money +
          ")\\s*$",
        "i"
      );
      var reJunk = /^(?:=====\s*PAGE|Red\.|UNIT[AÁ]RIO\s+TOTAL|ITEM\s+DESCRI)/i;

      var rows = [];
      var gaps = [[]];
      var lines = region.split("\n");
      for (var i = 0; i < lines.length; i++) {
        var ln = String(lines[i] || "").replace(/\s+/g, " ").trim();
        if (!ln || reJunk.test(ln)) continue;
        var m = reRow.exec(ln);
        if (m) {
          var vals = /(\S+)\s+(\S+)\s*$/.exec(ln);
          rows.push({ inline: m[1], qtd: m[2], und: m[3], vu: vals[1], vt: vals[2] });
          gaps.push([]);
        } else {
          gaps[gaps.length - 1].push(ln);
        }
      }
      if (rows.length < 5) return [];

      function tirarNumero(s, n) {
        var re = new RegExp("^0*" + n + "(?:\\s+|$)");
        return re.test(s) ? s.replace(re, "") : null;
      }
      for (var r = 0; r < rows.length; r++) {
        var n = r + 1;
        var semNum = tirarNumero(rows[r].inline, n);
        if (semNum !== null) {
          rows[r].inline = semNum;
        } else if (gaps[r + 1].length) {
          var prox = tirarNumero(gaps[r + 1][0], n);
          if (prox !== null) {
            if (prox) gaps[r + 1][0] = prox;
            else gaps[r + 1].shift();
          }
        }
      }

      function startsUpper(s) {
        var c0 = String(s || "").charAt(0);
        return c0 !== c0.toLowerCase();
      }
      var pre = [gaps[0]];
      var post = [];
      for (var k = 1; k < rows.length; k++) {
        var g = gaps[k];
        var s = -1;
        for (var b = g.length - 1; b >= 0; b--) {
          var antes = b === 0 ? rows[k - 1].inline : g[b - 1];
          if (startsUpper(g[b]) && !/,\s*$/.test(antes || "")) {
            s = b;
            break;
          }
        }
        if (s < 0) s = Math.ceil(g.length / 2);
        post.push(g.slice(0, s));
        pre.push(g.slice(s));
      }
      post.push(gaps[rows.length]);

      var out = [];
      for (var q = 0; q < rows.length; q++) {
        var row = rows[q];
        var qtd = utils.parseBrNum(row.qtd);
        var vu = utils.parseBrNum(row.vu);
        var vt = utils.parseBrNum(row.vt);
        if (!(qtd > 0) || !(vt > 0)) continue;
        var u = String(row.und).toUpperCase();
        var und = u === "ROL" ? "ROLO" : u === "UND" ? "UN" : u;
        var parts = (pre[q] || []).concat(row.inline ? [row.inline] : [], post[q] || []);
        var desc = cleanMunicipalDescription(parts.join(" "), 1400);
        var packed = packMunicipioRow(q + 1, qtd, und, desc, vu, vt);
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Conselheiro Mairinck — TR por lote:
     *   Lote: 1 - Lote 001
     *   Item Especificações Quant. Unid. Preço unit. máximo / Preço máximo total
     *   1 Avental Branco 70x120CM ... 40 UNID 14,61 584,40
     *   (descrição continua) ... TOTAL 584,40
     * Descrição vai da linha do item até o próximo item / "TOTAL"; o nº vira o do lote
     * quando o lote tem um item só.
     */
    function splitConselheiroMairinckBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (foldCeu(t).indexOf("conselheiro mairinck") < 0) return [];
      var start = t.search(/Lote:\s*\d+\s*-\s*Lote\s*\d+/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/\n\s*VALOR\s+TOTAL\s+R\$/i);
      if (end > 80) region = region.slice(0, end);

      var reLote = /^Lote:\s*(\d+)\s*-\s*Lote\s*\d+/i;
      var reRow = /^(\d{1,3})\s+(.*?)\s+(\d{1,6}(?:\.\d{3})*(?:,\d{1,3})?)\s+([A-Za-z]{2,6}\.?)\s+(\d{1,3}(?:\.\d{3})*,\d{2,4})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;
      var reTotal = /^TOTAL\s+\d{1,3}(?:\.\d{3})*,\d{2}\s*$/i;
      var reJunk = /^(?:=====\s*PAGE|M U N I C|CONSELHEIRO\s+MAIRINCK\s*$|ESTADO\s+DO\s+PARAN|PA\S+O\s+MUNICIPAL|Pra\S+a\s+Ot|CNPJ:|Site:|Pre\S+o\s+unit|Item\s+Especifica|m\S+ximo\s+total)/i;

      var blocos = [];
      var lote = null;
      var cur = null;
      var lines = region.split("\n");
      for (var i = 0; i < lines.length; i++) {
        var ln = String(lines[i] || "").replace(/\s+/g, " ").trim();
        if (!ln || reJunk.test(ln)) continue;
        var ml = reLote.exec(ln);
        if (ml) {
          if (cur) blocos.push(cur);
          cur = null;
          lote = { n: parseInt(ml[1], 10), itens: 0 };
          continue;
        }
        if (reTotal.test(ln)) {
          if (cur) blocos.push(cur);
          cur = null;
          continue;
        }
        var m = lote ? reRow.exec(ln) : null;
        if (m) {
          if (cur) blocos.push(cur);
          lote.itens++;
          cur = { lote: lote, item: parseInt(m[1], 10), row: m, desc: [m[2]] };
          continue;
        }
        if (cur) cur.desc.push(ln);
      }
      if (cur) blocos.push(cur);
      if (blocos.length < 5) return [];

      var out = [];
      for (var b = 0; b < blocos.length; b++) {
        var bl = blocos[b];
        var r = bl.row;
        var qtd = utils.parseBrNum(r[3]);
        var vu = utils.parseBrNum(r[5]);
        var vt = utils.parseBrNum(r[6]);
        if (!(qtd > 0) || !(vt > 0)) continue;
        var u = String(r[4]).toUpperCase().replace(/\.$/, "");
        var und = u === "UNID" || u === "UND" ? "UN" : u;
        var desc = cleanMunicipalDescription(bl.desc.join(" "), 4000);
        if (bl.lote.itens > 1) desc = "Lote " + bl.lote.n + " item " + bl.item + ": " + desc;
        var packed = packMunicipioRow(bl.lote.itens > 1 ? b + 1 : bl.lote.n, qtd, und, desc, vu, vt);
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Xambrê — TR "Item ITEM - DESCRIÇÃO UNIDADE QUANT. VALOR UNITARIO VALOR TOTAL":
     *   LAMPADA LED ALTA
     *   POTENCIA 80W 6500K R$          <- "R$" do unitário no fim da linha de cima
     *   28 Un. 50 R$ 3.499,50          <- item / unid / quant / total
     *   BIVOLT (C/ SELO 69,99          <- número do unitário na linha de baixo
     *   INMETRO E PROCEL)
     * A célula da descrição é centralizada: linhas acima da linha "R$" = linhas abaixo da
     * linha do unitário (contando só a mesma página). Os cortes entre itens são escolhidos
     * para equilibrar isso em todos os itens.
     */
    function splitXambreBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (foldCeu(t).indexOf("xambre") < 0) return [];
      var start = t.search(/Item\s+ITEM\s*-\s*DESCRI/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/\n\s*TOTAL:\s*R\$/i);
      if (end > 80) region = region.slice(0, end);

      var UNID = "(Un\\.?|Und\\.?|Unid\\.?|Par|P[cç]\\.?|Pct\\.?|Cx\\.?|Kg|Kit|Rolo|Rl\\.?|M|Mt|Mts|Jg|Cj|Lt|Gl|Br|Barra|Pe[cç]a)";
      var reRow = new RegExp(
        "^(\\d{1,3})\\s+(?:(.*?)\\s+)??(?:" + UNID + "\\s+)?(\\d{1,6}(?:\\.\\d{3})*)\\s+R\\$\\s*(\\d{1,3}(?:\\.\\d{3})*,\\d{2})\\s*$",
        "i"
      );
      var reUnidFim = new RegExp("\\s*\\b" + UNID + "\\s*$", "i");
      var reJunk = /^(?:=====\s*PAGE|PREFEITURA\s+MUNICIPAL\s*$|DE\s+XAMBR|ESTADO\s+DO\s+PARAN|UNITARIO\s*$|Item\s+ITEM)/i;
      var reVu = /(?:^|\s)(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;
      var reRs = /(?:^|\s)R\$\s*$/;

      var rows = [];
      var rowPage = [];
      var gaps = [[]];
      var page = 0;
      var inJunk = false;
      var lines = region.split("\n");
      for (var i = 0; i < lines.length; i++) {
        var ln = String(lines[i] || "").replace(/\s+/g, " ").trim();
        if (!ln) continue;
        if (reJunk.test(ln)) {
          if (!inJunk) page++;
          inJunk = true;
          continue;
        }
        inJunk = false;
        var m = reRow.exec(ln);
        if (m && parseInt(m[1], 10) === rows.length + 1) {
          rows.push(m);
          rowPage.push(page);
          gaps.push([]);
        } else {
          gaps[gaps.length - 1].push({ t: ln, p: page });
        }
      }
      if (rows.length < 10) return [];
      var N = rows.length;

      /* Separa em cada intervalo: linha do unitário (início), linha "R$" (fim) e o miolo. */
      var parts = [];
      for (var g = 0; g <= N; g++) {
        var G = gaps[g];
        var a = 0;
        var b = G.length;
        var vu = null;
        var rs = null;
        if (g > 0 && G.length && reVu.test(G[0].t)) {
          vu = G[0];
          a = 1;
        }
        if (g < N && b > a && reRs.test(G[b - 1].t)) {
          rs = G[b - 1];
          b--;
        }
        parts.push({ vu: vu, rs: rs, mid: G.slice(a, b) });
      }

      function countOnPage(arr, from, to, pg) {
        var n = 0;
        for (var c = from; c < to; c++) if (arr[c].p === pg) n++;
        return n;
      }
      /* item r (0-based): acima = parts[r].mid[sPre..], abaixo = parts[r+1].mid[..sPost] */
      function itemCost(r, sPre, sPost) {
        var up = parts[r].mid;
        var dn = parts[r + 1].mid;
        var above = countOnPage(up, r === 0 ? 0 : sPre, up.length, rowPage[r]);
        var below = countOnPage(dn, 0, r === N - 1 ? dn.length : sPost, rowPage[r]);
        return Math.abs(above - below);
      }
      var best = [];
      var back = [];
      for (var k = 1; k < N; k++) {
        var lenK = parts[k].mid.length;
        best[k] = [];
        back[k] = [];
        for (var s = 0; s <= lenK; s++) {
          var bv = Infinity;
          var bp = -1;
          if (k === 1) {
            bv = itemCost(0, 0, s);
          } else {
            for (var q = 0; q <= parts[k - 1].mid.length; q++) {
              var v = best[k - 1][q] + itemCost(k - 1, q, s);
              if (v < bv) {
                bv = v;
                bp = q;
              }
            }
          }
          best[k][s] = bv;
          back[k][s] = bp;
        }
      }
      var splits = [];
      if (N > 1) {
        var pick = 0;
        var pv = Infinity;
        for (var z = 0; z <= parts[N - 1].mid.length; z++) {
          var tot = best[N - 1][z] + itemCost(N - 1, z, 0);
          if (tot < pv) {
            pv = tot;
            pick = z;
          }
        }
        for (var kb = N - 1; kb >= 1; kb--) {
          splits[kb] = pick;
          pick = back[kb][pick];
        }
      }

      function txt(arr) {
        return arr.map(function (x) {
          return x.t;
        });
      }
      var out = [];
      for (var r = 0; r < N; r++) {
        var row = rows[r];
        var up = parts[r];
        var dn = parts[r + 1];
        var pre = r === 0 ? up.mid : up.mid.slice(splits[r]);
        var post = r === N - 1 ? dn.mid : dn.mid.slice(0, splits[r + 1]);
        var und = row[3] || "";
        var rsTxt = up.rs ? up.rs.t.replace(reRs, "").trim() : "";
        if (!und && reUnidFim.test(rsTxt)) {
          und = reUnidFim.exec(rsTxt)[1];
          rsTxt = rsTxt.replace(reUnidFim, "");
        }
        var vuTxt = "";
        var vuNum = 0;
        if (dn.vu) {
          vuNum = utils.parseBrNum(reVu.exec(dn.vu.t)[1]);
          vuTxt = dn.vu.t.replace(reVu, "").trim();
        }
        var qtd = utils.parseBrNum(row[4]);
        var vt = utils.parseBrNum(row[5]);
        if (!(qtd > 0) || !(vt > 0)) continue;
        if (!(vuNum > 0) || Math.abs(vuNum * qtd - vt) > Math.max(1, vt * 0.01)) vuNum = Math.round((vt / qtd) * 100) / 100;
        var u = String(und || "UN").toUpperCase().replace(/\.$/, "");
        if (u === "UNID" || u === "UND") u = "UN";
        var descParts = txt(pre).concat(rsTxt ? [rsTxt] : [], row[2] ? [row[2]] : [], vuTxt ? [vuTxt] : [], txt(post));
        var desc = cleanMunicipalDescription(descParts.join(" "), 1400);
        var packed = packMunicipioRow(r + 1, qtd, u, desc, vuNum, vt);
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Santa Izabel do Oeste — TR "Item Qtd. Und. Descrição do produto Cód. Almox. Valor Unitário Valor Total":
     *   1. 760 Par Luva de segurança confeccionada em 149588 8,22 6.247,20
     *   (descrição continua nas linhas seguintes)
     * Só aceita o próximo nº esperado ("10. Indicada para..." dentro da descrição não é item).
     */
    function splitSantaIzabelBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (foldCeu(t).indexOf("santa izabel") < 0) return [];
      var start = t.search(/Item\s+Qtd\.?\s+Und\.?\s+Descri/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/\n\s*VALOR\s+TOTAL:\s*R\$/i);
      if (end > 80) region = region.slice(0, end);

      var reRow = /^(\d{1,3})\.\s+(\d{1,6}(?:\.\d{3})*)\s+([A-Za-z]{2,8}\.?)\s+(.*?)\s*(\d{5,7})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s*$/;
      var reJunk = /^(?:=====\s*PAGE|C\S+d\.\s*$|Valor\s+Valor\s*$|Item\s+Qtd|Unit\S+rio\s+Total\s*$|Almox\.?\s*$)/i;

      var blocos = [];
      var cur = null;
      var lines = region.split("\n");
      for (var i = 0; i < lines.length; i++) {
        var ln = String(lines[i] || "").replace(/\s+/g, " ").trim();
        if (!ln || reJunk.test(ln)) continue;
        var m = reRow.exec(ln);
        if (m && parseInt(m[1], 10) === blocos.length + (cur ? 2 : 1)) {
          if (cur) blocos.push(cur);
          cur = { row: m, desc: [m[4]] };
          continue;
        }
        if (cur) cur.desc.push(ln);
      }
      if (cur) blocos.push(cur);
      if (blocos.length < 5) return [];

      var out = [];
      for (var b = 0; b < blocos.length; b++) {
        var r = blocos[b].row;
        var qtd = utils.parseBrNum(r[2]);
        var vu = utils.parseBrNum(r[6]);
        var vt = utils.parseBrNum(r[7]);
        if (!(qtd > 0) || !(vt > 0)) continue;
        var u = String(r[3]).toUpperCase().replace(/\.$/, "");
        var und = u === "UND" || u === "UNID" ? "UN" : u;
        var desc = cleanMunicipalDescription(blocos[b].desc.join(" "), 2000);
        var packed = packMunicipioRow(parseInt(r[1], 10), qtd, und, desc, vu, vt);
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    /**
     * Palotina — Anexo I "Item Cód Descrição do Material unid Qtd Média R$ Total R$":
     *   1 52183 Abraçadeira de nylon 280x4,8mm c/100 pac 208 14,88 3.095,04
     * Só a primeira tabela (até TOTAL). As pesquisas de preço repetem os itens fora de ordem.
     */
    function splitPalotinaBlocks(full) {
      var t = limparPagina(full).replace(/\r\n?/g, "\n");
      if (foldCeu(t).indexOf("palotina") < 0) return [];
      var start = t.search(/Item\s+C[oó]d\s+Descri\S*\s+do\s+Material\s+unid\s+Qtd\s+M[eé]dia/i);
      if (start < 0) return [];
      var region = t.slice(start);
      var end = region.search(/\n\s*TOTAL\s+\d{1,3}(?:\.\d{3})*,\d{2}|\n\s*2\.2\s+Detalhamento/i);
      if (end > 80) region = region.slice(0, end);

      var reRow = new RegExp(
        "^(\\d{1,3})\\s+(\\d{4,6})\\s+(.*?)\\s+(pac|unid|und|kg|m|mt|barra)\\s+(\\d{1,3}(?:\\.\\d{3})+|\\d{1,6})\\s+(\\d{1,3}(?:\\.\\d{3})*,\\d{2})\\s+(\\d{1,3}(?:\\.\\d{3})*,\\d{2})\\s*$",
        "i"
      );
      var reJunk = /^(?:=====\s*PAGE|Munic[ií]pio\s+de\s+Palotina|Rua\s+Aldir|Fone\s*\(|Email|Item\s+C[oó]d\s+Descri)/i;

      var blocos = [];
      var cur = null;
      var lines = region.split("\n");
      for (var i = 0; i < lines.length; i++) {
        var ln = String(lines[i] || "").replace(/\s+/g, " ").trim();
        if (!ln || reJunk.test(ln)) continue;
        var m = reRow.exec(ln);
        if (m && parseInt(m[1], 10) === blocos.length + (cur ? 2 : 1)) {
          if (cur) blocos.push(cur);
          cur = { row: m, desc: [m[3]] };
          continue;
        }
        if (cur) cur.desc.push(ln);
      }
      if (cur) blocos.push(cur);
      if (blocos.length < 10) return [];

      var out = [];
      for (var b = 0; b < blocos.length; b++) {
        var r = blocos[b].row;
        var qtd = utils.parseBrNum(r[5]);
        var vu = utils.parseBrNum(r[6]);
        var vt = utils.parseBrNum(r[7]);
        if (!(qtd > 0) || !(vt > 0)) continue;
        var u = String(r[4]).toUpperCase();
        var und = u === "UNID" || u === "UND" ? "UN" : u;
        var desc = cleanMunicipalDescription(blocos[b].desc.join(" "), 2000);
        var packed = packMunicipioRow(parseInt(r[1], 10), qtd, und, desc, vu, vt);
        if (utils.isLinhaProdutoEdital(packed)) out.push(packed);
      }
      return out;
    }

    deps.packMunicipioRow = packMunicipioRow;
    deps.splitGodoyMoreiraBlocks = splitGodoyMoreiraBlocks;
    deps.splitSaoJoaoIvaiBlocks = splitSaoJoaoIvaiBlocks;
    deps.splitCambeBlocks = splitCambeBlocks;
    deps.splitItapejaraBlocks = splitItapejaraBlocks;
    deps.splitSaoJosePinhaisBlocks = splitSaoJosePinhaisBlocks;
    deps.splitTermoReferenciaUndBlocks = splitTermoReferenciaUndBlocks;
    deps.splitJandaiaCatmatBlocks = splitJandaiaCatmatBlocks;
    deps.splitCeuAzulBlocks = splitCeuAzulBlocks;
    deps.splitPiraquaraBlocks = splitPiraquaraBlocks;
    deps.splitSarandiEletricosBlocks = splitSarandiEletricosBlocks;
    deps.splitTomazinaNatalBlocks = splitTomazinaNatalBlocks;
    deps.splitMarquinhoNatalBlocks = splitMarquinhoNatalBlocks;
    deps.splitTerraRoxaNatalBlocks = splitTerraRoxaNatalBlocks;
    deps.splitIbaitiLoteBlocks = splitIbaitiLoteBlocks;
    deps.splitCornelioLoteBlocks = splitCornelioLoteBlocks;
    deps.splitPatoBrancoTrBlocks = splitPatoBrancoTrBlocks;
    deps.splitClevelandiaBlocks = splitClevelandiaBlocks;
    deps.splitConselheiroMairinckBlocks = splitConselheiroMairinckBlocks;
    deps.splitXambreBlocks = splitXambreBlocks;
    deps.splitSantaIzabelBlocks = splitSantaIzabelBlocks;
    deps.splitPalotinaBlocks = splitPalotinaBlocks;

    if (typeof bag.registerModelos === "function") {
      bag.registerModelos([
        {
          id: "godoy-moreira",
          label: "Godoy Moreira (1Doc — LOTE ORDEM CÓD)",
          family: "municipais",
          split: "splitGodoyMoreiraBlocks",
          minItems: 2,
          priority: 30,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              /LOTE\s+ORDEM\s+C[OÓ]D\.?\s*ITEM\s+DESCRICAO/i.test(raw) ||
              (/Godoy\s+Moreira/i.test(raw) &&
                /\b\d{1,2}\s+1\s+\d{5}\s+\S[\s\S]{0,80}?\s+(?:UNID|PR)\s+\d+\s+\d{1,3}(?:\.\d{3})*,\d{2}/i.test(
                  raw
                ))
            );
          }
        },
        {
          id: "sao-joao-ivai",
          label: "São João do Ivaí (Lote/Especificação)",
          family: "municipais",
          split: "splitSaoJoaoIvaiBlocks",
          minItems: 2,
          priority: 40,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              /Lote\/\s*Especifica[cç][aã]o/i.test(raw) ||
              (/S[aã]o\s+Jo[aã]o\s+do\s+Iva[ií]/i.test(raw) &&
                /M[aá]x\.?\s*Unit\.?\s+M[aá]x\.?\s*Total/i.test(raw))
            );
          }
        },
        {
          id: "cambe",
          label: "Cambé — tabela municipal ITEM/ESPECIFICAÇÕES",
          family: "municipais",
          split: "splitCambeBlocks",
          minItems: 2,
          priority: 50,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              /3\.\s*DESCRI\s*ÇÃ\s*O DETALHADA DO OBJETO/i.test(raw) &&
              /ITEM\s+ESPECIFICA\s*ÇÕ\s*ES\s+UNID\.\s+QTDE\./i.test(raw)
            );
          }
        },
        {
          id: "itapejara",
          label: "Itapejara D'Oeste — LOTE materiais",
          family: "municipais",
          split: "splitItapejaraBlocks",
          minItems: 2,
          priority: 60,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              /Itapejara\s+D[’']?Oeste/i.test(raw) &&
              /LOTE\s+N[º°]\s*0?1\s*[–-]\s*MATERIAIS/i.test(raw)
            );
          }
        },
        {
          id: "sao-jose-pinhais",
          label: "São José dos Pinhais — Anexo II orçamento",
          family: "municipais",
          split: "splitSaoJosePinhaisBlocks",
          minItems: 2,
          priority: 70,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              /S[aã]o\s+Jos[eé]\s+dos\s+Pinhais/i.test(raw) &&
              /ANEXO\s+II\s+OR[CÇ]AMENTO DA ADMINISTRA[CÇ][AÃ]O/i.test(raw)
            );
          }
        },
        {
          id: "jandaia-catmat",
          label: "Jandaia do Sul — ITEM/UNIDADE/QTD/CATMAT",
          family: "municipais",
          split: "splitJandaiaCatmatBlocks",
          minItems: 6,
          priority: 42,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              /ITEM\s+CATMAT\s+ESPECIFICA/i.test(raw) ||
              (/Jandaia\s+do\s+Sul/i.test(raw) &&
                /\b\d{1,2}\s+(?:Rolo|Unidade|Pacote)\s+\d{1,5}\s+\d{5,8}\s+/i.test(raw))
            );
          }
        },
        {
          id: "ceu-azul-tr",
          label: "Céu Azul — Termo de Referência ITEM/QTD/UN (4 casas)",
          family: "municipais",
          split: "splitCeuAzulBlocks",
          minItems: 20,
          priority: 36,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              (f.indexOf("ceu azul") >= 0 &&
                (f.indexOf("valor unitario") >= 0 ||
                  f.indexOf("lotes exclusivos me epp") >= 0 ||
                  /,\d{4}\s+\d{1,3}(?:\.\d{3})*,\d{4}/.test(String(raw || "")))) ||
              (f.indexOf("lotes exclusivos me epp") >= 0 &&
                f.indexOf("descricao do produto") >= 0)
            );
          }
        },
        {
          id: "piraquara-tr",
          label: "Piraquara — TR Grupo/Item QTD R$ R$",
          family: "municipais",
          split: "splitPiraquaraBlocks",
          minItems: 12,
          priority: 33,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              f.indexOf("piraquara") >= 0 &&
              (f.indexOf("valor unit") >= 0 || f.indexOf("descricao dos itens") >= 0)
            );
          }
        },
        {
          id: "sarandi-eletricos",
          label: "Sarandi — Item/COD/UNID/R$ (materiais elétricos)",
          family: "municipais",
          split: "splitSarandiEletricosBlocks",
          minItems: 12,
          priority: 34,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              (f.indexOf("sarandi") >= 0 || f.indexOf("929307") >= 0) &&
              (f.indexOf("item") >= 0 && f.indexOf("cod") >= 0 && /R\$/.test(String(raw || "")))
            );
          }
        },
        {
          id: "tomazina-natal",
          label: "Tomazina — LOTE/ITEM/UND/QTD/R$ (decoração natalina)",
          family: "municipais",
          split: "splitTomazinaNatalBlocks",
          minItems: 6,
          priority: 35,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              f.indexOf("tomazina") >= 0 &&
              (f.indexOf("preco unt") >= 0 || f.indexOf("item und qtd") >= 0 || f.indexOf("total dos lotes") >= 0)
            );
          }
        },
        {
          id: "marquinho-natal",
          label: "Marquinho — TR ITEM/UN/QTDE (enfeites natalinos)",
          family: "municipais",
          split: "splitMarquinhoNatalBlocks",
          minItems: 8,
          priority: 28,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              (f.indexOf("marquinho") >= 0 || f.indexOf("01612552") >= 0) &&
              (f.indexOf("descricao do item") >= 0 || /ITEM\s+DESCRI[CÇ][AÃ]O DO ITEM/i.test(raw))
            );
          }
        },
        {
          id: "terra-roxa-natal",
          label: "Terra Roxa — CATMAT/Unidade (Natal Luz Comprasnet)",
          family: "municipais",
          split: "splitTerraRoxaNatalBlocks",
          minItems: 20,
          priority: 27,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              (f.indexOf("terra roxa") >= 0 || f.indexOf("987921") >= 0) &&
              (f.indexOf("catmat") >= 0 || /DESCRI[CÇ][AÃ]O DO OBJETO/i.test(raw))
            );
          }
        },
        {
          id: "ibaiti-lotes",
          label: "Ibaiti — BLL Termo de Referência por lote",
          family: "municipais",
          split: "splitIbaitiLoteBlocks",
          minItems: 8,
          priority: 18,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              (f.indexOf("ibaiti") >= 0 || f.indexOf("77008068") >= 0) &&
              /Lote:\s*\d+\s*-\s*Lote\s*\d+/i.test(raw) &&
              /Item\s+C[oó]digo do Nome do produto/i.test(raw)
            );
          }
        },
        {
          id: "cornelio-lotes",
          label: "Cornélio Procópio — TR Lote/Item/Qt./Un (descrição em volta)",
          family: "municipais",
          split: "splitCornelioLoteBlocks",
          minItems: 2,
          priority: 19,
          tryWithoutHint: true,
          hint: function (raw) {
            var f = foldCeu(raw);
            return (
              f.indexOf("cornelio procopio") >= 0 &&
              /Lote\s+Item\s+Qt\.?\s+Un\s+DESCRI/i.test(raw)
            );
          }
        },
        {
          id: "pato-branco-tr",
          label: "Pato Branco — TR Item/Qtde/Und (descrição centralizada)",
          family: "municipais",
          split: "splitPatoBrancoTrBlocks",
          minItems: 10,
          priority: 20,
          tryWithoutHint: true,
          hint: function (raw) {
            return foldCeu(raw).indexOf("pato branco") >= 0 && /Item\s+Qtde\s+Und\s+Descri/i.test(raw);
          }
        },
        {
          id: "clevelandia-itens",
          label: "Clevelândia — ITEM/DESCRIÇÃO/QTDE/UND/VALOR (preço no meio da descrição)",
          family: "municipais",
          split: "splitClevelandiaBlocks",
          minItems: 5,
          priority: 21,
          tryWithoutHint: true,
          hint: function (raw) {
            return foldCeu(raw).indexOf("clevelandia") >= 0 && /ITEM\s+DESCRI\S*\s+QTDE\s+UND\s+VALOR/i.test(raw);
          }
        },
        {
          id: "conselheiro-mairinck-lotes",
          label: "Conselheiro Mairinck — TR por lote (Item/Especificações/Quant./Unid.)",
          family: "municipais",
          split: "splitConselheiroMairinckBlocks",
          minItems: 5,
          priority: 22,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              foldCeu(raw).indexOf("conselheiro mairinck") >= 0 &&
              /Lote:\s*\d+\s*-\s*Lote\s*\d+/i.test(raw) &&
              /Item\s+Especifica\S*\s+Quant\.?\s+Unid/i.test(raw)
            );
          }
        },
        {
          id: "xambre-tr",
          label: "Xambrê — TR Item/Descrição/Unidade/Quant./Valor (unitário quebrado)",
          family: "municipais",
          split: "splitXambreBlocks",
          minItems: 10,
          priority: 23,
          tryWithoutHint: true,
          hint: function (raw) {
            return foldCeu(raw).indexOf("xambre") >= 0 && /Item\s+ITEM\s*-\s*DESCRI/i.test(raw);
          }
        },
        {
          id: "santa-izabel-tr",
          label: "Santa Izabel do Oeste — TR Item/Qtd./Und./Descrição/Cód. Almox.",
          family: "municipais",
          split: "splitSantaIzabelBlocks",
          minItems: 5,
          priority: 24,
          tryWithoutHint: true,
          hint: function (raw) {
            return foldCeu(raw).indexOf("santa izabel") >= 0 && /Item\s+Qtd\.?\s+Und\.?\s+Descri/i.test(raw);
          }
        },
        {
          id: "palotina-tr",
          label: "Palotina — TR Item/Cód/Descrição/unid/Qtd/Média/Total",
          family: "municipais",
          split: "splitPalotinaBlocks",
          minItems: 10,
          priority: 22,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              foldCeu(raw).indexOf("palotina") >= 0 &&
              /Item\s+C[oó]d\s+Descri\S*\s+do\s+Material\s+unid\s+Qtd\s+M[eé]dia/i.test(raw)
            );
          }
        },
        {
          id: "termo-referencia-und",
          label: "Termo de Referência — ITEM/UNID/QTDE/valores (Mauá da Serra e similares)",
          family: "municipais",
          split: "splitTermoReferenciaUndBlocks",
          minItems: 8,
          priority: 75,
          tryWithoutHint: true,
          hint: function (raw) {
            return (
              (/Mau[aá]\s+da\s+Serra/i.test(raw) &&
                /\b(?:METROS|PE[CÇ]AS|ROLOS)\s+\d{2,}\s+\d{1,3}(?:\.\d{3})*,\d{2}\s+\d{1,3}(?:\.\d{3})*,\d{2}/i.test(
                  raw
                )) ||
              (/ITEM\s+DESCRI[CÇ][AÃ]O\s+UNID\.?\s+QTDE/i.test(raw) &&
                /\b(?:METROS|PE[CÇ]AS|ROLOS)\s+\d{2,}\s+\d+,\d{2}\s+\d{1,3}(?:\.\d{3})*,\d{2}/i.test(
                  raw
                ))
            );
          }
        }
      ]);
    }
  };

})(window.LICSYSTEM || (window.LICSYSTEM = {}));
