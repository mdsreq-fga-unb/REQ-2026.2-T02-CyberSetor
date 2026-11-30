"""Testes dos cartões de requisitos da seção 8 (hooks/cartoes.py).

Rodar na raiz do repositório: python -m pytest tests/test_cartoes.py
"""
import importlib.util
import re
import sys
from pathlib import Path

import pytest
from mkdocs.exceptions import PluginError

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "hooks"))
_spec = importlib.util.spec_from_file_location("cartoes", RAIZ / "hooks" / "cartoes.py")
cartoes = importlib.util.module_from_spec(_spec)
sys.modules["cartoes"] = cartoes
_spec.loader.exec_module(cartoes)

SECAO8 = (RAIZ / "docs" / "requisitos" / "8-requisitos.md").read_text(encoding="utf-8")
BACKLOG = (RAIZ / "docs" / "requisitos" / "10-backlog.md").read_text(encoding="utf-8")


def test_faixa_expande_intervalos():
    assert cartoes.faixa("RF01 a RF03, RF09") == ["RF01", "RF02", "RF03", "RF09"]
    assert cartoes.faixa("RF04, RF18") == ["RF04", "RF18"]


def test_um_cartao_por_requisito_com_a_ancora_original():
    saida = cartoes.compor(SECAO8, cartoes.carregar(SECAO8, BACKLOG))
    rfs = set(re.findall(r'<a id="(rf\d+)"></a>\*\*RF', SECAO8))
    rnfs = set(re.findall(r'<a id="(rnf\d+)"></a>\*\*RNF', SECAO8))
    assert rfs and rnfs
    for ancora in rfs | rnfs:
        assert saida.count(f'id="{ancora}"') == 1, ancora
    assert "| Identificador |" not in saida.split("## 8.4")[0]


def test_destino_vem_da_10_2_4_e_classe_da_10_2_7():
    f = cartoes.carregar(SECAO8, BACKLOG)
    saida = cartoes.compor(SECAO8, f)

    def destino(ancora):
        return re.search(rf'<article [^>]*id="{ancora}" data-destino="(\w+)"', saida).group(1)

    for cod, info in f.destino.items():
        assert destino(cod.lower()) == ("mvp" if info["destino"].startswith("MVP") else "fora"), cod
    for r, c in f.classe_rnf.items():
        assert destino(r.lower()) == ("fora" if c.startswith("Evolutivos") else "mvp"), r


def test_historia_ligada_ao_backlog_e_rnf_inverso():
    linha = (
        '| <a id="rf16"></a>**RF16** | Registrar frequência | Permitir registrar. | OE03 \\| [HU-09a](10-backlog.md#hu-09a) |'
    )
    f = cartoes.Fontes(
        destino={"RF16": {"valor": "2", "esforco": "3", "destino": "Incremento 3"}},
        classe_rnf={},
        matriz_rf={"RF16": {"gargalo": "G03", "historia": "HU-09a (CA-09a.1)", "cobertura": "Total"}},
        rnf_rfs={"RNF09": {"origem": "", "texto": "RF16 a RF19", "transversal": False, "rfs": ["RF16", "RF17"]}},
    )
    html = cartoes.cartao_rf(linha, f)
    assert 'data-destino="fora"' in html and "Fora do MVP · Incremento 3" in html
    assert "[HU-09a](10-backlog.md#hu-09a)" in html and "CA-09a.1" in html
    assert "[RNF09](#rnf09)" in html


def test_selo_aplicado_antes_vai_para_o_cartao():
    linha = (
        "| <a id=\"rf01\"></a>**RF01** <span class='selo selo--concluido' data-situacao='concluido'>Concluído</span> "
        "| Cadastrar | Desc. | MROSC \\| [HU-01a](10-backlog.md#hu-01a) |"
    )
    f = cartoes.Fontes(destino={"RF01": {"valor": "4", "esforco": "1", "destino": "MVP"}})
    html = cartoes.cartao_rf(linha, f)
    assert 'data-situacao="concluido"' in html and "selo--concluido" in html


def test_falha_sem_a_tabela_de_destino():
    with pytest.raises(PluginError):
        cartoes.carregar(SECAO8, "# 10. Backlog\n")


def test_matriz_vira_trilhas_e_cartao_fica_enxuto():
    saida = cartoes.compor(SECAO8, cartoes.carregar(SECAO8, BACKLOG))
    matriz = saida.split("## 8.4", 1)[1].split("## 8.5", 1)[0]
    for tipo in ("rf", "rnf", "g", "cp"):
        assert f"rt-lista--{tipo}" in matriz, tipo
    assert 'id="m-rf01"' in matriz and 'id="m-rnf19"' in matriz
    assert "| **RF01** |" not in matriz
    cartoes_ = saida.split("## 8.4", 1)[0]
    # O gargalo e o link de volta à matriz ficam só na matriz (recolhida na página).
    assert "ver na 8.4.1" not in cartoes_ and "rq-item__rotulo\">Gargalo" not in cartoes_
    assert "rq-item__rotulo\">Origem" in cartoes_ and "rq-item__rotulo\">Métrica" in cartoes_


def test_matriz_recolhida_em_details_continua_lida():
    md = SECAO8.replace("### 8.4.2", '### 8.4.2\n\n<details class="note" markdown="1">\n<summary>Ver</summary>\n', 1)
    md = md.replace("### 8.4.3", "</details>\n\n### 8.4.3", 1)
    saida = cartoes.compor(md, cartoes.carregar(md, BACKLOG))
    assert "rt-lista--rnf" in saida and "<summary>Ver</summary>" in saida


def test_historia_do_cartao_e_so_a_dona():
    linha = '| <a id="rf36"></a>**RF36** | Emitir relatório | Desc. | MROSC art. 63 |'
    f = cartoes.Fontes(
        destino={"RF36": {"hus": ["HU-05a"], "valor": "4", "esforco": "2", "destino": "MVP"}},
        matriz_rf={"RF36": {"gargalo": "G06", "historia": "HU-05a (CA-05a.1, CA-05a.4); HU-04a (CA-04a.6)",
                            "cobertura": "Total"}},
    )
    html = cartoes.cartao_rf(linha, f)
    historia = re.search(r'rq-item__rotulo">História</span><span class="rq-item__valor">(.*?)</span></div>', html).group(1)
    assert "HU-05a" in historia and "CA-05a.1, CA-05a.4" in historia and "HU-04a" not in historia
    assert 'Também verificado em</span><span class="rq-item__valor">[HU-04a](10-backlog.md#hu-04a) <span class="rq-ca">CA-04a.6</span>' in html
    assert 'data-historias="HU-05a"' in html


def test_cartoes_do_documento_mostram_a_dona_da_ficha():
    f = cartoes.carregar(SECAO8, BACKLOG)
    saida = cartoes.compor(SECAO8, f)
    for cod, info in f.destino.items():
        m = re.search(rf'<article [^>]*id="{cod.lower()}"[^>]*data-historias="([^"]*)"', saida)
        assert m and m.group(1).split() == info["hus"], cod


def test_nome_do_requisito_so_no_cartao():
    # O nome fica na 8.2 e na 8.3; as trilhas da 8.4 levam só o código, que liga ao cartão.
    saida = cartoes.compor(SECAO8, cartoes.carregar(SECAO8, BACKLOG))
    nomes = re.findall(r'^\| <a id="rn?f\d+"></a>\*\*RN?F\d+\*\*[^|]*\| ([^|]+?) \|', SECAO8, re.M)
    assert len(nomes) > 60
    matriz = saida.split("## 8.4", 1)[1].split("### 8.4.3", 1)[0]
    for nome in nomes:
        assert saida.count(f">{nome}</p>") == 1, nome
        assert nome not in matriz, nome
    assert '<span class="rt-val">[RF01](#rf01)</span>' in matriz
    assert '<span class="rt-val">[RNF19](#rnf19)</span>' in matriz
    m = re.search(r'id="m-rf36"(.*?)\n</div>', matriz, re.S).group(1)
    assert "G06" in m and "HU-05a (CA-05a.1, CA-05a.4); HU-04a (CA-04a.6)" in m and "MROSC art. 63 a 66" in m
    m = re.search(r'id="m-rnf01"(.*?)\n</div>', matriz, re.S).group(1)
    assert "HU-01b (CA-01b.3)" in m and 'href="#rf04"' in m and 'href="#rf18"' in m


def test_matriz_do_documento_lida_pelas_colunas_certas():
    f = cartoes.carregar(SECAO8, BACKLOG)
    assert f.matriz_rf["RF07"] == {"gargalo": "G02", "historia": "HU-02b (CA-02b.1)", "cobertura": "Total"}
    assert f.matriz_rf["RF30"]["cobertura"] == "Parcial"
    assert f.rnf_rfs["RNF06"] == {"origem": "LGPD art. 18", "texto": "RF27", "transversal": False, "rfs": ["RF27"]}
    assert f.rnf_rfs["RNF03"]["transversal"] and f.rnf_rfs["RNF03"]["rfs"] == []


def test_cada_cartao_de_rnf_mostra_a_situacao_da_8_3_1():
    f = cartoes.carregar(SECAO8, BACKLOG)
    saida = cartoes.compor(SECAO8, f)
    rnfs = re.findall(r'<a id="rnf\d+"></a>\*\*(RNF\d+)\*\*', SECAO8)
    assert set(f.situacao_rnf) == set(rnfs)
    for cod in rnfs:
        cartao = re.search(rf'id="{cod.lower()}".*?</article>', saida, re.S).group(0)
        assert f"[{f.situacao_rnf[cod]}](#{cartoes.ANCORA_831})" in cartao, cod


def test_falha_com_rnf_sem_situacao_ou_situacao_desconhecida():
    sem_rnf03 = re.sub(r"^\| \[RNF03\]\(#rnf03\) \|.*\n", "", SECAO8, flags=re.M)
    with pytest.raises(PluginError, match="RNF03"):
        cartoes.carregar(sem_rnf03, BACKLOG)
    inventada = SECAO8.replace("| [RNF03](#rnf03) | Atendido |", "| [RNF03](#rnf03) | Quase lá |")
    with pytest.raises(PluginError, match="situação desconhecida"):
        cartoes.carregar(inventada, BACKLOG)
