// Este é o conteúdo completo para o seu arquivo main.js

import './ipriced.css' // Importa seu arquivo de estilos

/* ===== Firebase Persistência (Método Moderno e Seguro) ===== */
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";

// 1. Lendo as variáveis de ambiente de forma segura do arquivo .env
const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// 2. Inicializando os serviços do Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
let currentUser = null;


// Login simples
async function login() {
    const email = prompt("Informe seu email:");
    const senha = prompt("Informe sua senha:");
    try {
        const userCred = await signInWithEmailAndPassword(auth, email, senha);
        currentUser = userCred.user;
        alert("Login efetuado!");
        initFirebaseData();
    } catch (e) {
        alert("Erro ao logar: " + e.message);
    }
}

// Store no Firestore
const store = {
    async get(k, def = []) {
        if (!currentUser) return def;
        const ref = doc(db, "usuarios", currentUser.uid);
        const snap = await getDoc(ref);
        return snap.exists() ? (snap.data()[k] ?? def) : def;
    },
    async set(k, v) {
        if (!currentUser) return;
        const ref = doc(db, "usuarios", currentUser.uid);
        await setDoc(ref, { [k]: v }, { merge: true });
    }
};

// Ao logar, carregar dados
async function initFirebaseData() {
    ingredientes = await store.get("Ingredientes", []);
    receitas = await store.get("Receitas", []);
    custos = await store.get("Custos", []);
    encomendas = await store.get("Encomendas", []);
    renderIngredientes();
    renderReceitas(); // Esta função agora também chama popularReceitasIFood()
    renderCustos();
    renderEncomendas();
    refreshIngredientOptions();
}

// Detecta login automático
onAuthStateChanged(auth, (user) => {
    if (user) {
        // Se o usuário está logado, carregue os dados
        currentUser = user;
        initFirebaseData();
    } else {
        // Se NÃO está logado, redirecione para a página de login
        console.log("Usuário não autenticado, redirecionando para o login...");
        window.location.href = '/'; // Redireciona para a raiz (index.html)
    }
});

/* ===== Estado ===== */
let ingredientes = [];
let receitas = [];
let custos = [];
let encomendas = [];
let produtosDaEncomendaAtual = [];

/* ===== Navegação SPA ===== */
document.querySelectorAll('.tab, .mobile-tab').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.tab, .mobile-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

        btn.classList.add('active');
        const desktopBtn = document.querySelector(`.tab[data-view="${btn.dataset.view}"]`);
        if (desktopBtn) desktopBtn.classList.add('active');

        document.getElementById(btn.dataset.view).classList.add('active');

        document.getElementById('mobileDropdown').classList.remove('show');
    });
});

document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    document.getElementById('mobileDropdown').classList.toggle('show');
});


/* ===== ENTER navegação ===== */
document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        const focusables = Array.from(document.querySelectorAll('input,select,button.primary'))
            .filter(el => el.offsetParent !== null);
        const i = focusables.indexOf(document.activeElement);
        if (i > -1 && i < focusables.length - 1) { focusables[i + 1].focus(); e.preventDefault(); }
    }
});

/* ===== Helpers ===== */
const toBase = (q, u) => (u === 'kg' || u === 'L') ? q * 1000 : q;
const unitGroup = (u) => (u === 'g' || u === 'kg') ? 'massa' : (u === 'ml' || u === 'L') ? 'volume' : 'un';
const money = (n) => 'R$ ' + (n || 0).toFixed(2).replace('.', ',');

/* ===== Ingredientes ===== */
const $ingList = document.getElementById('lista-ingredientes');
function renderIngredientes() {
    $ingList.innerHTML = '';
    if (!ingredientes.length) {
        $ingList.innerHTML = '<div class="item"><small class="muted">Nenhum ingrediente cadastrado.</small></div>';
        return;
    }
    ingredientes.forEach(i => {
        const baseFactor = (i.unit === 'kg' || i.unit === 'L') ? 1000 : 1;
        const baseUnit = i.unit === 'kg' ? 'g' : i.unit === 'L' ? 'ml' : i.unit;
        const unitValue = i.preco / (i.qtd * baseFactor);
        const el = document.createElement('div'); el.className = 'item';
        el.innerHTML = `
      <div>
        <strong>${i.nome}</strong><br />
        <small class="muted">${money(i.preco)} por ${i.qtd} ${i.unit}</small><br />
        <small>Valor unitário: <strong>R$ ${unitValue.toFixed(4).replace('.', ',')} / ${baseUnit}</strong></small>
      </div>
      <button class="delete" title="Excluir" onclick="removeIngrediente('${i.id}')">🗑️</button>`;
        $ingList.appendChild(el);
    });
}
window.removeIngrediente = (id) => {
    if (!confirm('Tem certeza que deseja excluir este ingrediente?')) return;
    ingredientes = ingredientes.filter(x => x.id !== id);
    store.set('Ingredientes', ingredientes);
    renderIngredientes();
    refreshIngredientOptions();
};
document.getElementById('btn-add-ing').addEventListener('click', () => {
    const nome = document.getElementById('ing-nome').value.trim();
    const preco = parseFloat((document.getElementById('ing-preco').value || '').replace(',', '.'));
    const qtd = parseFloat((document.getElementById('ing-qtd').value || '').replace(',', '.'));
    const unit = document.getElementById('ing-unit').value;
    if (!nome || !preco || !qtd || !unit) return alert('Preencha todos os campos.');
    ingredientes.push({ id: crypto.randomUUID(), nome, preco, qtd, unit });
    store.set('Ingredientes', ingredientes);
    document.getElementById('ing-nome').value = '';
    document.getElementById('ing-preco').value = '';
    document.getElementById('ing-qtd').value = '';
    document.getElementById('ing-unit').value = '';
    renderIngredientes();
    refreshIngredientOptions();
});

/* ===== Custos ===== */
const $custosList = document.getElementById('lista-custos-variaveis');
const $recEmbalagemSelect = document.getElementById('rec-embalagem');

function renderCustos() {
    $custosList.innerHTML = '';
    if (!custos.length) {
        $custosList.innerHTML = '<div class="item"><small class="muted">Nenhum custo cadastrado.</small></div>';
    } else {
        custos.forEach(c => {
            const el = document.createElement('div');
            el.className = 'item';
            el.innerHTML = `
                <div>
                    <strong>${c.nome}</strong><br />
                    <small class="muted">Custo: ${money(c.valor)}</small>
                </div>
                <button class="delete" title="Excluir" onclick="removeCusto('${c.id}')">🗑️</button>`;
            $custosList.appendChild(el);
        });
    }
    renderCustoOptions();
}

function renderCustoOptions() {
    $recEmbalagemSelect.innerHTML = '<option value="">Nenhuma</option>';
    custos.forEach(c => {
        $recEmbalagemSelect.innerHTML += `<option value="${c.id}">${c.nome} - ${money(c.valor)}</option>`;
    });
}

window.removeCusto = (id) => {
    if (!confirm('Tem certeza que deseja excluir este custo?')) return;
    custos = custos.filter(c => c.id !== id);
    store.set('Custos', custos);
    renderCustos();
};

document.getElementById('btn-add-custo-var').addEventListener('click', () => {
    const nome = document.getElementById('custo-nome').value.trim();
    const valor = parseFloat((document.getElementById('custo-valor').value || '').replace(',', '.'));
    if (!nome || !valor) {
        return alert('Preencha o nome e o valor do custo.');
    }
    custos.push({ id: crypto.randomUUID(), nome, valor });
    store.set('Custos', custos);
    renderCustos();
    document.getElementById('custo-nome').value = '';
    document.getElementById('custo-valor').value = '';
});


/* ===== Receitas ===== */
const $rows = document.getElementById('rec-rows');
function makeRow() {
    const row = document.createElement('div'); row.className = 'inline';
    row.innerHTML = `
    <select class="select ing-select" style="flex:2"></select>
    <input class="input qty-input" type="number" step="0.01" placeholder="Ex.: 200" style="flex:1" />
    <select class="select unit-input" style="flex:1">
      <option value="" disabled selected>Un de medida</option>
      <option>g</option><option>ml</option><option>kg</option><option>L</option><option>un</option>
    </select>
    <button class="delete" title="Remover" onclick="this.parentElement.remove()">🗑️</button>`;
    $rows.appendChild(row);
    populateOneSelect(row.querySelector('.ing-select'));
}
function populateOneSelect(sel) {
    const current = sel.value || '';
    sel.innerHTML = `<option value="" disabled selected>Selecione</option>` +
        ingredientes.map(i => `<option value="${i.id}">${i.nome}</option>`).join('');
    if (current && Array.from(sel.options).some(o => o.value === current)) sel.value = current;
}
function refreshIngredientOptions() {
    document.querySelectorAll('.ing-select').forEach(populateOneSelect);
}
document.getElementById('btn-add-row').addEventListener('click', makeRow);
for (let i = 0; i < 4; i++) makeRow();

function calcular() {
    const mao = parseFloat((document.getElementById('rec-mao').value || '0').replace(',', '.')) || 0;
    const margem = parseFloat((document.getElementById('rec-margem').value || '0').replace(',', '.')) || 0;
    const custosFixos = parseFloat((document.getElementById('rec-custos-fixos').value || '0').replace(',', '.')) || 0;
    const rendimento = parseFloat((document.getElementById('rec-rendimento').value || '').replace(',', '.'));

    const embalagemId = $recEmbalagemSelect.value;
    const embalagemCusto = custos.find(c => c.id === embalagemId)?.valor || 0;

    let custoIng = 0;
    document.querySelectorAll('#rec-rows .inline').forEach(row => {
        const ingId = row.querySelector('.ing-select').value;
        const qtd = parseFloat((row.querySelector('.qty-input').value || '').replace(',', '.'));
        const u = row.querySelector('.unit-input').value;
        if (!ingId || !qtd || !u) return;
        const ing = ingredientes.find(x => x.id === ingId);
        if (!ing || unitGroup(ing.unit) !== unitGroup(u)) return;
        const custoBase = ing.preco / toBase(ing.qtd, ing.unit);
        custoIng += custoBase * toBase(qtd, u);
    });

    const custoProducao = custoIng + embalagemCusto + mao;
    const custoComFixos = custoProducao / (1 - (custosFixos / 100));
    const precoSugerido = custoComFixos * (1 + margem / 100);
    const lucro = precoSugerido - custoComFixos;
    const valorPorUnidade = rendimento ? precoSugerido / rendimento : 0;

    const nome = (document.getElementById('rec-nome').value || '—').trim() || '—';
    const box = document.getElementById('rec-resultado');
    box.style.display = 'block';
    box.innerHTML = `
      <div class="result-row"><span class="result-title">Receita</span><span>${nome}</span></div>
      <div class="result-row"><span>Custo ingredientes</span><span>${money(custoIng)}</span></div>
      <div class="result-row"><span>Embalagem</span><span>${money(embalagemCusto)}</span></div>
      <div class="result-row"><span>Mão de obra</span><span>${money(mao)}</span></div>
      <div class="result-row"><span>Custos Fixos (${custosFixos}%)</span><span>${money(custoComFixos - custoProducao)}</span></div>
      <hr>
      <div class="result-row"><span><strong>Custo Total de Produção</strong></span><span><strong>${money(custoComFixos)}</strong></span></div>
      <hr>
      <div class="result-row"><span>Margem de Lucro (${margem}%)</span><span>${money(lucro)}</span></div>
      <div class="result-row" style="border-top:1px dashed #ddd">
          <span class="result-title">Valor total da receita</span>
          <span class="result-title">${money(precoSugerido)}</span>
      </div>
      <div class="result-row">
          <span>Valor sugerido por unidade</span>
          <span>${rendimento ? money(valorPorUnidade) : '—'}</span>
      </div>`;
    return { nome, mao, margem, rendimento, linhas: [], embalagemId, custosFixos, custoIng, custoTotal: custoComFixos, precoSugerido };
}
document.getElementById('btn-calcular').addEventListener('click', calcular);

function salvarReceita() {
    const nome = document.getElementById('rec-nome').value.trim();
    if (!nome) return alert('Informe o nome da receita.');
    const res = calcular();
    const linhas = [];
    document.querySelectorAll('#rec-rows .inline').forEach(row => {
        const ingId = row.querySelector('.ing-select').value;
        const qtd = row.querySelector('.qty-input').value.trim();
        const unit = row.querySelector('.unit-input').value;
        if (ingId && qtd && unit) linhas.push({ ingId, qtd, unit });
    });
    if (!linhas.length) return alert('Adicione ao menos um ingrediente.');

    const rec = {
        id: crypto.randomUUID(),
        nome: res.nome,
        mao: res.mao,
        margem: res.margem,
        rendimento: res.rendimento,
        custosFixos: res.custosFixos,
        embalagemId: res.embalagemId,
        linhas,
        custoTotal: res.custoTotal,
        preco: res.precoSugerido
    };
    receitas.push(rec); store.set('Receitas', receitas);
    renderReceitas(); alert('Receita salva!');
}
document.getElementById('btn-salvar-receita').addEventListener('click', salvarReceita);

function renderReceitas() {
    const list = document.getElementById('lista-receitas'); list.innerHTML = '';
    if (!receitas.length) return list.innerHTML = '<div class="item"><small class="muted">Nenhuma receita salva.</small></div>';
    receitas.slice().reverse().forEach(r => {
        const div = document.createElement('div'); div.className = 'item';
        div.innerHTML = `
      <div>
        <strong>${r.nome}</strong><br />
        <small>Custo: ${money(r.custoTotal)} | Preço: ${money(r.preco)}</small>
      </div>
      <button class="delete" onclick="removeReceita('${r.id}')">🗑️</button>`;
        list.appendChild(div);
    });
    popularReceitasIFood(); // ATUALIZA A LISTA NA CALCULADORA IFOOD
}
window.removeReceita = (id) => {
    if (!confirm('Tem certeza que deseja excluir esta receita?')) return;
    receitas = receitas.filter(x => x.id !== id);
    store.set('Receitas', receitas);
    renderReceitas();
};

/* ===== Encomendas ===== */
const $produtosEncomendaList = document.getElementById('produtos-encomenda');
const $modal = document.getElementById('selectReceitaModal');
const $modalList = document.getElementById('modal-lista-receitas');
const $encValorTotal = document.getElementById('enc-valor-total');

document.getElementById('btn-add-prod-encomenda').addEventListener('click', () => {
    $modalList.innerHTML = '';
    if (!receitas.length) {
        $modalList.innerHTML = '<div class="item"><small class="muted">Nenhuma receita salva para adicionar.</small></div>';
    } else {
        receitas.forEach(r => {
            const el = document.createElement('div');
            el.className = 'item modal-item';
            el.innerHTML = `<span><strong>${r.nome}</strong> (${money(r.preco)})</span>`;
            el.onclick = () => adicionarProdutoNaEncomenda(r.id);
            $modalList.appendChild(el);
        });
    }
    $modal.style.display = 'flex';
});

document.getElementById('btnCancelModal').addEventListener('click', () => {
    $modal.style.display = 'none';
});

function adicionarProdutoNaEncomenda(receitaId) {
    const receita = receitas.find(r => r.id === receitaId);
    if (!receita) return;

    const quantidade = parseInt(prompt(`Qual a quantidade de "${receita.nome}"?`, "1"));
    if (!quantidade || quantidade <= 0) return;

    produtosDaEncomendaAtual.push({
        receitaId: receita.id,
        nome: receita.nome,
        quantidade: quantidade,
        precoUnitario: receita.preco,
        precoTotal: receita.preco * quantidade
    });

    $modal.style.display = 'none';
    renderProdutosDaEncomenda();
}

function renderProdutosDaEncomenda() {
    $produtosEncomendaList.innerHTML = '';
    if (!produtosDaEncomendaAtual.length) {
        $produtosEncomendaList.innerHTML = '<div class="item"><small class="muted">Nenhum produto adicionado.</small></div>';
    } else {
        produtosDaEncomendaAtual.forEach((p, index) => {
            const el = document.createElement('div');
            el.className = 'item';
            el.innerHTML = `
                <div>
                    <strong>${p.quantidade}x ${p.nome}</strong><br>
                    <small>${money(p.precoUnitario)} / un. = <strong>${money(p.precoTotal)}</strong></small>
                </div>
                <button class="delete" onclick="removerProdutoDaEncomenda(${index})">🗑️</button>
            `;
            $produtosEncomendaList.appendChild(el);
        });
    }
    updateEncomendaTotal();
}

window.removerProdutoDaEncomenda = (index) => {
    produtosDaEncomendaAtual.splice(index, 1);
    renderProdutosDaEncomenda();
};

function updateEncomendaTotal() {
    const total = produtosDaEncomendaAtual.reduce((acc, p) => acc + p.precoTotal, 0);
    $encValorTotal.textContent = money(total);
}

function clearEncomendaForm() {
    document.getElementById('enc-nome').value = '';
    document.getElementById('enc-data').value = '';
    document.getElementById('enc-sinal').value = '';
    document.getElementById('enc-status-pgto').value = 'Pendente';
    produtosDaEncomendaAtual = [];
    renderProdutosDaEncomenda();
}

document.getElementById('btn-add-enc').addEventListener('click', () => {
    const nome = document.getElementById('enc-nome').value.trim();
    const data = document.getElementById('enc-data').value;
    const sinal = parseFloat((document.getElementById('enc-sinal').value || '0').replace(',', '.')) || 0;
    const statusPgto = document.getElementById('enc-status-pgto').value;
    const valorTotal = produtosDaEncomendaAtual.reduce((acc, p) => acc + p.precoTotal, 0);

    if (!nome || !data || !produtosDaEncomendaAtual.length) {
        return alert('Preencha cliente, data e adicione ao menos um produto.');
    }

    encomendas.push({
        id: crypto.randomUUID(),
        nome,
        data,
        sinal,
        statusPgto,
        valorTotal,
        statusProducao: 'Em andamento',
        produtos: produtosDaEncomendaAtual
    });

    store.set('Encomendas', encomendas);
    renderEncomendas();
    alert('Encomenda adicionada!');
    clearEncomendaForm();
});

function renderEncomendas() {
    const list = document.getElementById('lista-encomendas');
    list.innerHTML = '';
    if (!encomendas.length) {
        return list.innerHTML = '<div class="item"><small class="muted">Nenhuma encomenda registrada.</small></div>';
    }

    encomendas.slice().sort((a, b) => a.data.localeCompare(b.data)).forEach(e => {
        const div = document.createElement('div');
        div.className = 'item';
        const dataFormatada = e.data ? new Date(e.data + 'T03:00:00').toLocaleDateString('pt-BR') : '—';
        const produtosStr = e.produtos.map(p => `${p.quantidade}x ${p.nome}`).join(', ');
        const saldoDevedor = e.valorTotal - e.sinal;

        div.innerHTML = `
            <div>
                <strong>${dataFormatada}</strong> — ${e.nome}<br />
                <small><strong>Produtos:</strong> ${produtosStr}</small><br>
                <small><strong>Total:</strong> ${money(e.valorTotal)} | <strong>Sinal:</strong> ${money(e.sinal)} | <strong>Restante:</strong> ${money(saldoDevedor)}</small>
                <div class="inline" style="gap:10px; margin-top: 5px;">
                  <select class="select" onchange="updateStatusProducao('${e.id}', this.value)">
                      <option ${e.statusProducao === 'Em andamento' ? 'selected' : ''}>Em andamento</option>
                      <option ${e.statusProducao === 'Pronto para entrega' ? 'selected' : ''}>Pronto para entrega</option>
                      <option ${e.statusProducao === 'Entregue' ? 'selected' : ''}>Entregue</option>
                      <option ${e.statusProducao === 'Cancelado' ? 'selected' : ''}>Cancelado</option>
                  </select>
                   <select class="select" onchange="updateStatusPgto('${e.id}', this.value)">
                      <option ${e.statusPgto === 'Pendente' ? 'selected' : ''}>Pendente</option>
                      <option ${e.statusPgto === 'Sinal Pago' ? 'selected' : ''}>Sinal Pago</option>
                      <option ${e.statusPgto === 'Pago Integralmente' ? 'selected' : ''}>Pago Integralmente</option>
                  </select>
                </div>
            </div>
            <button class="delete" onclick="removeEncomenda('${e.id}')">🗑️</button>`;
        list.appendChild(div);
    });
}

window.updateStatusProducao = (id, val) => {
    const item = encomendas.find(x => x.id === id);
    if (item) { item.statusProducao = val; store.set('Encomendas', encomendas); }
};
window.updateStatusPgto = (id, val) => {
    const item = encomendas.find(x => x.id === id);
    if (item) { item.statusPgto = val; store.set('Encomendas', encomendas); }
};
window.removeEncomenda = (id) => {
    if (!confirm('Tem certeza que deseja excluir esta encomenda?')) return;
    encomendas = encomendas.filter(x => x.id !== id);
    store.set('Encomendas', encomendas);
    renderEncomendas();
};

/* ===== NOVA SEÇÃO DA CALCULADORA IFOOD ===== */
const $ifoodReceitaSelect = document.getElementById('ifood-receita-select');
const $ifoodResultado = document.getElementById('ifood-resultado');

function popularReceitasIFood() {
    const currentVal = $ifoodReceitaSelect.value;
    $ifoodReceitaSelect.innerHTML = '<option value="" disabled selected>Selecione a receita...</option>';
    receitas.forEach(r => {
        $ifoodReceitaSelect.innerHTML += `<option value="${r.id}">${r.nome}</option>`;
    });
    $ifoodReceitaSelect.value = currentVal; // Mantém a receita selecionada se a lista for atualizada
}

document.getElementById('btn-calcular-ifood').addEventListener('click', () => {
    const receitaId = $ifoodReceitaSelect.value;
    const precoVenda = parseFloat((document.getElementById('ifood-preco-venda').value || '0').replace(',', '.'));
    const taxaPlano = parseFloat((document.getElementById('ifood-taxa-plano').value || '0').replace(',', '.'));
    const custoEmbalagem = parseFloat((document.getElementById('ifood-custo-embalagem').value || '0').replace(',', '.'));
    const outrosCustos = parseFloat((document.getElementById('ifood-outros-custos').value || '0').replace(',', '.'));

    if (!receitaId || !precoVenda || !taxaPlano) {
        return alert('Selecione uma receita e preencha o preço de venda e a taxa do iFood.');
    }

    const receita = receitas.find(r => r.id === receitaId);
    if (!receita) {
        return alert('Receita não encontrada.');
    }

    const custoBaseProduto = receita.custoTotal;
    const valorComissaoIFood = precoVenda * (taxaPlano / 100);
    const valorRecebido = precoVenda - valorComissaoIFood;
    const custoTotalVenda = custoBaseProduto + custoEmbalagem + outrosCustos;
    const lucroLiquido = valorRecebido - custoTotalVenda;
    const margemLucro = (lucroLiquido / precoVenda) * 100;

    $ifoodResultado.style.display = 'block';
    $ifoodResultado.innerHTML = `
        <div class="result-row"><span class="result-title">Análise de Venda: ${receita.nome}</span></div>
        <div class="result-row"><span>Preço de Venda no App</span><span>${money(precoVenda)}</span></div>
        <div class="result-row"><span>Comissão iFood (${taxaPlano}%)</span><span style="color: #d9534f;">- ${money(valorComissaoIFood)}</span></div>
        <div class="result-row" style="border-top:1px dashed #ddd">
            <span class="result-title">Valor Líquido Recebido</span>
            <span class="result-title">${money(valorRecebido)}</span>
        </div>
        <br>
        <div class="result-row"><span>Custo do Produto</span><span style="color: #d9534f;">- ${money(custoBaseProduto)}</span></div>
        <div class="result-row"><span>Custo da Embalagem</span><span style="color: #d9534f;">- ${money(custoEmbalagem)}</span></div>
        <div class="result-row"><span>Outros Custos</span><span style="color: #d9534f;">- ${money(outrosCustos)}</span></div>
         <div class="result-row" style="border-top:1px dashed #ddd">
            <span class="result-title">Custo Total por Venda</span>
            <span class="result-title">${money(custoTotalVenda)}</span>
        </div>
        <br>
        <div class="result-row" style="background: #e8f5e9; padding: 10px; border-radius: 5px;">
            <span class="result-title" style="font-size: 1.1em;">Lucro Líquido por Venda</span>
            <span class="result-title" style="font-size: 1.1em; color: ${lucroLiquido > 0 ? '#2e7d32' : '#d9534f'};">${money(lucroLiquido)}</span>
        </div>
        <div class="result-row" style="text-align: right; margin-top: 5px;">
             <small>Margem de Lucro: <strong>${margemLucro.toFixed(2).replace('.', ',')}%</strong></small>
        </div>
    `;
});


/* ===== Conversores ===== */
document.getElementById('btn-conv-basico').addEventListener('click', () => {
    const val = parseFloat((document.getElementById('conv-val').value || '').replace(',', '.'));
    const from = document.getElementById('conv-from').value;
    const to = document.getElementById('conv-to').value;
    const out = document.getElementById('conv-res-basico');
    if (!val || !from || !to) return alert('Preencha valor e unidades.');
    const gf = (u) => (u === 'g' || u === 'kg') ? 'massa' : (u === 'ml' || u === 'L') ? 'volume' : 'un';
    if (gf(from) !== gf(to)) {
        out.style.display = 'block';
        out.innerHTML = '<div class="result-row"><span>Conversão inválida</span><span>Tipos diferentes</span></div>';
        return;
    }
    let base = from === 'kg' || from === 'L' ? val * 1000 : val;
    let res = to === 'kg' || to === 'L' ? base / 1000 : base;
    out.style.display = 'block';
    out.innerHTML = `<div class="result-row"><span>Resultado</span><span><strong>${res}</strong> ${to}</span></div>`;
});

const culMap = {
    cup_sugar: { to: 'g', factor: 200 },
    cup_flour: { to: 'g', factor: 120 },
    tbsp: { to: 'ml', factor: 15 },
    tsp: { to: 'ml', factor: 5 },
    egg: { to: 'g', factor: 50 },
};

document.getElementById('btn-conv-cul').addEventListener('click', () => {
    const val = parseFloat((document.getElementById('cul-val').value || '').replace(',', '.'));
    const from = document.getElementById('cul-from').value;
    const to = document.getElementById('cul-to').value;
    const out = document.getElementById('conv-res-cul');
    if (!val || !from || !to) {
        alert('Preencha todos os campos do conversor culinário.');
        return;
    }
    const rule = culMap[from];
    if (!rule || rule.to !== to) {
        out.style.display = 'block';
        out.innerHTML = `<div class="result-row"><span>Conversão inválida</span><span>Verifique as unidades</span></div>`;
        return;
    }
    const resultado = val * rule.factor;
    out.style.display = 'block';
    out.innerHTML = `<div class="result-row"><span>Resultado</span><span><strong>${resultado.toFixed(2)}</strong> ${to}</span></div>`;
});

// Inicializa o formulário da encomenda
renderProdutosDaEncomenda();

// Adicione este bloco no final do seu arquivo main.js

/* ===== Logout ===== */
async function logout() {
    // Pede confirmação ao usuário para evitar cliques acidentais
    if (confirm('Tem certeza que deseja sair?')) {
        try {
            await signOut(auth);
            alert('Você saiu com sucesso!');
            location.reload(); // Recarrega a página para acionar o verificador de login
        } catch (error) {
            console.error('Erro ao fazer logout:', error);
            alert('Ocorreu um erro ao sair.');
        }
    }
}

// Conecta a função de logout ao botão com id="btnLogout"
document.getElementById('btnLogout').addEventListener('click', logout);


