const express = require('express');
const mysql = require('mysql2/promise');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
// 1. Configuração do Banco de Dados
const conn = mysql.createPool({
  database: 'oficina_db',
  user: 'root',
  password: '',
  host: 'localhost'
});
// 2. Inicialização e Configuração do Express
const APP = express();
APP.use(express.static('public'));
APP.use(express.json());
APP.use(express.urlencoded({ extended: true }));
APP.set('view engine', 'ejs');
APP.set('views', './views');
// 3. Configurção da Sessão com tempo de expiração de 30 minutos
APP.use(session({
  secret: 'chave_secreta_oficina_2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 30 * 60 * 1000 } // 30 minutos
}));
APP.use((req, res, next) => {
  if (req.session && req.session.usuario) {
    res.locals.sessaoRestanteMs = req.session.cookie.expires
      ? Math.max(0, new Date(req.session.cookie.expires).getTime() - Date.now())
      : (req.session.cookie.maxAge || 30 * 60 * 1000);
  } else {
    res.locals.sessaoRestanteMs = null;
  }
  next();
});
// 4. Funções de Criptografia AES-256 para o CPF (LGDP)
const ALGORITHM = 'aes-256-cbc';
const CHAVE = crypto.scryptSync('chave_secreta_oficina_2026', 'salt', 32);

function criptografarCPF(cpf) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, CHAVE, iv);
  let encrypted = cipher.update(cpf, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}
function descriptografarCPF(encryptedCPF) {
  if (!encryptedCPF || !encryptedCPF.includes(':')) {
    return encryptedCPF;
  }

  try {
    const [ivHex, encrypted] = encryptedCPF.split(':');
    const iv = Buffer.from(ivHex, 'hex');

    if (iv.length !== 16 || !encrypted) {
      return encryptedCPF;
    }

    const decipher = crypto.createDecipheriv(ALGORITHM, CHAVE, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    console.warn('CPF fora do padrão criptografado:', encryptedCPF);
    return encryptedCPF;
  }
}
// 5. Middleware para verificar se o usuário está logado
function verificarLogin(req, res, next) {
    if(!req.session.usuario) {
        return res.redirect('/login');
    }
    next();
}
//=======================================
//ROTAS DE AUTENTICAÇÃO E TELA PRINCIAL
//=======================================
APP.get('/login', (req, res) => {
    res.render('login.ejs', { erro: null });
});
APP.post('/login', async (req, res) => {
     const { email, senha } = req.body;

     const [rows] = await conn.query(
        'select * from usuario where email = ?',[email]);

    if (rows.length === 0 || !bcrypt.compareSync(senha,rows[0].senha)){
        return res.render('login.ejs',{erro: 'E-mail ou senha inválidos.',
            sucesso: null});
    }
    req.session.usuario = {
        id: rows[0].id_usuario,
        nome: rows[0].nome
    };
    res.redirect('/');

    });
APP.post('/cadastrar', async (req, res) => {
    const { nome, email, senha } = req.body;

    try {
        const senhaHash = bcrypt.hashSync(senha, 10);
        await conn.query(
            'INSERT INTO usuario (nome, email, senha) VALUES (?, ?, ?)',
            [nome, email, senhaHash]
        );
        res.render('login.ejs', {
            erro: null,
            sucesso: 'Usuário cadastrado com sucesso! Faça login.'
        });
} catch (err) {
        console.log('ERRO NO CADASTRO:', err);
        res.render('login.ejs', {
            erro: 'E-mail já cadastrado ou erro ao salvar.',
            sucesso: null
        });
    }
});

APP.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    });
});

APP.get('/', verificarLogin, (req, res) => {
    res.render('home.ejs', { usuario: req.session.usuario });
});
APP.get('/cliente/lista',verificarLogin, async (req, res) => {
    const busca = req.query.busca || '';
    const cmd = busca
        ? 'SELECT  * FROM CLIENTE WHERE NOME LIKE ? OR EMAIL LIKE ?'
        : 'SELECT  * FROM CLIENTE';
    const params = busca ? [`%${busca}%`, `%${busca}%`] : [];
    const [dados] = await conn.query(cmd, params);
    //descriptofrafar o CPF antes de enviar para a tela
    dados.forEach(cliente => {
        cliente.cpf = descriptografarCPF(cliente.cpf);
    });
    res.render('clientes/lista.ejs', {dados, busca,usuario: req.session.usuario});
});

APP.get('/cliente/criar', verificarLogin, (req, res) => {
    res.render('clientes/criar.ejs', {usuario: req.session.usuario});
});
APP.post('/cliente/criar', verificarLogin, async (req, res) => {
    const { nome, cpf, telefone, email } = req.body;

    if (!nome?.trim() || !cpf?.trim() || !telefone?.trim() || !email?.trim()) {
        return res.status(400).send('Todos os campos do cliente são obrigatórios.');
    }

    const cpfCriptografado = criptografarCPF(cpf.trim());
    const cmd = 'INSERT INTO CLIENTE (NOME, CPF, TELEFONE, EMAIL) VALUES (?, ?, ?, ?)';
    await conn.query(cmd, [nome.trim(), cpfCriptografado, telefone.trim(), email.trim()]);
    res.redirect('/cliente/lista');
});

APP.get('/cliente/editar/:id', verificarLogin, async (req, res) => {
    const id = req.params.id;
    const [rows] = await conn.query('SELECT * FROM cliente WHERE id_cliente = ?', [id]);
    if (rows.length === 0) {
        return res.redirect('/cliente/lista');
    }
    const dado = rows[0];
    dado.cpf = descriptografarCPF(dado.cpf);
    res.render('clientes/editar.ejs', { dado, usuario: req.session.usuario });
});

APP.post('/cliente/editar', verificarLogin, async (req, res) => {
    const { id, nome, cpf, telefone, email } = req.body;

    if (!nome?.trim() || !cpf?.trim() || !telefone?.trim() || !email?.trim()) {
        return res.status(400).send('Todos os campos do cliente são obrigatórios.');
    }

    const cpfCriptografado = criptografarCPF(cpf.trim());
    const cmd = 'UPDATE cliente SET nome = ?, cpf = ?, telefone = ?, email = ? WHERE id_cliente = ?';
    await conn.query(cmd, [nome.trim(), cpfCriptografado, telefone.trim(), email.trim(), id]);

    res.redirect('/cliente/lista');
});
APP.get('/cliente/apagar/:id', verificarLogin, async (req, res) => {
    const id = req.params.id;
    const [rows] = await conn.query('SELECT * FROM cliente WHERE id_cliente = ?', [id]);

    if (rows.length === 0) {
        return res.redirect('/cliente/lista');
    }

    res.render('clientes/apagar.ejs', { dado: rows[0], usuario: req.session.usuario });
});
APP.post('/cliente/apagar', verificarLogin, async (req, res) => {
    try {
        const { id } = req.body;
        await conn.query('DELETE FROM cliente WHERE id_cliente = ?', [id]);
        res.redirect('/cliente/lista');
    } catch (err) {
        console.error('ERRO AO APAGAR CLIENTE:', err);
        if (err.errno === 1451) {
            return res.status(400).send('Não é possível excluir este cliente porque existem veículos vinculados a ele. Apague os veículos primeiro.');
        }
        res.status(500).send('Erro ao apagar cliente.');
    }
});

//=======================================
//ROTAS DE VEÍCULOS E AGENDAMENTOS
//=======================================
APP.get('/veiculo/lista', verificarLogin, async (req, res) => {
    try {
        const cmd = `
            SELECT 
                veiculos.id_veiculo,
                veiculos.marca,
                veiculos.modelo,
                veiculos.ano,
                veiculos.cor,
                veiculos.placa,
                cliente.nome AS cliente_nome
            FROM veiculos
            LEFT JOIN cliente ON veiculos.id_cliente = cliente.id_cliente
        `;
        const [veiculos] = await conn.query(cmd);

        res.render('veiculos/listar.ejs', {
            veiculos,
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO LISTAR VEÍCULOS:', err);
        res.status(500).send('Erro ao carregar a lista de veículos.');
    }
});

APP.get('/veiculo/criar', verificarLogin, async (req, res) => {
    try {
        const [clientes] = await conn.query('SELECT id_cliente, nome FROM cliente ORDER BY nome');
        res.render('veiculos/criar.ejs', {
            clientes,
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO ABRIR FORMULÁRIO DE VEÍCULO:', err);
        res.redirect('/veiculo/lista');
    }
});

APP.post('/veiculo/criar', verificarLogin, async (req, res) => {
    try {
        const { marca, modelo, ano, cor, placa, id_cliente } = req.body;

        if (!marca?.trim() || !modelo?.trim() || !ano || !cor?.trim() || !placa?.trim() || !id_cliente) {
            return res.status(400).send('Todos os campos do veículo são obrigatórios.');
        }

        const placaFormatada = placa.replace('-', '').trim().toUpperCase();
        const cmd = 'INSERT INTO veiculos (placa, marca, modelo, ano, cor, id_cliente) VALUES (?, ?, ?, ?, ?, ?)';
        await conn.query(cmd, [placaFormatada, marca.trim(), modelo.trim(), ano, cor.trim(), id_cliente]);
        res.redirect('/veiculo/lista');
    } catch (err) {
        console.error('ERRO AO CADASTRAR VEÍCULO:', err);
        res.status(500).send('Erro ao cadastrar veículo.');
    }
});

APP.get('/veiculo/editar/:id', verificarLogin, async (req, res) => {
    try {
        const id = req.params.id;
        const [rows] = await conn.query('SELECT * FROM veiculos WHERE id_veiculo = ?', [id]);

        if (rows.length === 0) {
            return res.redirect('/veiculo/lista');
        }

        const [clientes] = await conn.query('SELECT id_cliente, nome FROM cliente ORDER BY nome');

        res.render('veiculos/editar.ejs', {
            dado: rows[0],
            clientes,
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO CARREGAR EDIÇÃO DE VEÍCULO:', err);
        res.redirect('/veiculo/lista');
    }
});

APP.post('/veiculo/editar', verificarLogin, async (req, res) => {
    try {
        const { id, marca, modelo, ano, cor, placa, id_cliente } = req.body;

        if (!marca?.trim() || !modelo?.trim() || !ano || !cor?.trim() || !placa?.trim() || !id_cliente) {
            return res.status(400).send('Todos os campos do veículo são obrigatórios.');
        }

        const placaFormatada = placa.replace('-', '').trim().toUpperCase();
        const cmd = 'UPDATE veiculos SET placa = ?, marca = ?, modelo = ?, ano = ?, cor = ?, id_cliente = ? WHERE id_veiculo = ?';
        await conn.query(cmd, [placaFormatada, marca.trim(), modelo.trim(), ano, cor.trim(), id_cliente, id]);
        res.redirect('/veiculo/lista');
    } catch (err) {
        console.error('ERRO AO ATUALIZAR VEÍCULO:', err);
        res.status(500).send('Erro ao atualizar veículo.');
    }
});

APP.get('/veiculo/apagar/:id', verificarLogin, async (req, res) => {
    try {
        const id = req.params.id;
        const cmd = `
            SELECT veiculos.*, cliente.nome AS cliente_nome
            FROM veiculos
            LEFT JOIN cliente ON veiculos.id_cliente = cliente.id_cliente
            WHERE veiculos.id_veiculo = ?
        `;
        const [rows] = await conn.query(cmd, [id]);

        if (rows.length === 0) {
            return res.redirect('/veiculo/lista');
        }

        res.render('veiculos/apagar.ejs', {
            dado: rows[0],
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO CARREGAR EXCLUSÃO DE VEÍCULO:', err);
        res.redirect('/veiculo/lista');
    }
});

APP.post('/veiculo/apagar', verificarLogin, async (req, res) => {
    try {
        const { id } = req.body;
        await conn.query('DELETE FROM veiculos WHERE id_veiculo = ?', [id]);
        res.redirect('/veiculo/lista');
    } catch (err) {
        console.error('ERRO AO APAGAR VEÍCULO:', err);
        res.status(500).send('Erro ao apagar veículo.');
    }
});

// LISTAR AGENDAMENTOS
APP.get('/agendamento/lista', verificarLogin, async (req, res) => {
    try {
        const cmd = `
            SELECT 
                agendamento.id_agendamento,
                DATE_FORMAT(agendamento.data_agendamento, '%d/%m/%Y') AS data,
                DATE_FORMAT(agendamento.data_agendamento, '%H:%i') AS hora,
                agendamento.servico,
                veiculos.modelo AS veiculo_modelo,
                veiculos.placa AS veiculo_placa,
                cliente.nome AS cliente_nome
            FROM agendamento
            LEFT JOIN veiculos ON agendamento.id_veiculo = veiculos.id_veiculo
            LEFT JOIN cliente ON veiculos.id_cliente = cliente.id_cliente
            ORDER BY agendamento.data_agendamento ASC
        `;
        const [agendamentos] = await conn.query(cmd);

        res.render('agendamentos/lista.ejs', {
            agendamentos,
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO LISTAR AGENDAMENTOS:', err);
        res.status(500).send('Erro ao carregar a lista de agendamentos.');
    }
});

// CRIAR AGENDAMENTO
APP.get('/agendamento/criar', verificarLogin, async (req, res) => {
    try {
        const cmd = `
            SELECT 
                veiculos.id_veiculo,
                veiculos.modelo,
                veiculos.placa,
                cliente.nome AS cliente_nome
            FROM veiculos
            LEFT JOIN cliente ON veiculos.id_cliente = cliente.id_cliente
            ORDER BY cliente.nome ASC, veiculos.modelo ASC
        `;
        const [veiculos] = await conn.query(cmd);

        res.render('agendamentos/criar.ejs', {
            veiculos,
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO ABRIR FORMULÁRIO DE AGENDAMENTO:', err);
        res.redirect('/agendamento/lista');
    }
});

APP.post('/agendamento/criar', verificarLogin, async (req, res) => {
    try {
        const { data, hora, id_veiculo, servico } = req.body;

        if (!data || !hora || !id_veiculo || !servico?.trim()) {
            return res.status(400).send('Todos os campos do agendamento são obrigatórios.');
        }

        const data_agendamento = `${data} ${hora}`;
        const cmd = 'INSERT INTO agendamento (id_veiculo, data_agendamento, servico) VALUES (?, ?, ?)';
        await conn.query(cmd, [id_veiculo, data_agendamento, servico.trim()]);
        res.redirect('/agendamento/lista');
    } catch (err) {
        console.error('ERRO AO CADASTRAR AGENDAMENTO:', err);
        res.status(500).send('Erro ao cadastrar agendamento.');
    }
});

// EDITAR AGENDAMENTO
APP.get('/agendamento/editar/:id', verificarLogin, async (req, res) => {
    try {
        const id = req.params.id;
        const cmd = `
            SELECT 
                id_agendamento,
                id_veiculo,
                DATE_FORMAT(data_agendamento, '%Y-%m-%d') AS data,
                DATE_FORMAT(data_agendamento, '%H:%i') AS hora,
                servico
            FROM agendamento
            WHERE id_agendamento = ?
        `;
        const [rows] = await conn.query(cmd, [id]);

        if (rows.length === 0) {
            return res.redirect('/agendamento/lista');
        }

        const cmdVeiculos = `
            SELECT 
                veiculos.id_veiculo,
                veiculos.modelo,
                veiculos.placa,
                cliente.nome AS cliente_nome
            FROM veiculos
            LEFT JOIN cliente ON veiculos.id_cliente = cliente.id_cliente
            ORDER BY cliente.nome ASC, veiculos.modelo ASC
        `;
        const [veiculos] = await conn.query(cmdVeiculos);

        res.render('agendamentos/editar.ejs', {
            dado: rows[0],
            veiculos,
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO CARREGAR EDIÇÃO DE AGENDAMENTO:', err);
        res.redirect('/agendamento/lista');
    }
});

APP.post('/agendamento/editar', verificarLogin, async (req, res) => {
    try {
        const { id, data, hora, id_veiculo, servico } = req.body;

        if (!data || !hora || !id_veiculo || !servico?.trim()) {
            return res.status(400).send('Todos os campos do agendamento são obrigatórios.');
        }

        const data_agendamento = `${data} ${hora}`;
        const cmd = 'UPDATE agendamento SET id_veiculo = ?, data_agendamento = ?, servico = ? WHERE id_agendamento = ?';
        await conn.query(cmd, [id_veiculo, data_agendamento, servico.trim(), id]);
        res.redirect('/agendamento/lista');
    } catch (err) {
        console.error('ERRO AO ATUALIZAR AGENDAMENTO:', err);
        res.status(500).send('Erro ao atualizar agendamento.');
    }
});

// APAGAR AGENDAMENTO
APP.get('/agendamento/apagar/:id', verificarLogin, async (req, res) => {
    try {
        const id = req.params.id;
        const cmd = `
            SELECT 
                agendamento.id_agendamento,
                DATE_FORMAT(agendamento.data_agendamento, '%d/%m/%Y') AS data,
                DATE_FORMAT(agendamento.data_agendamento, '%H:%i') AS hora,
                agendamento.servico,
                veiculos.modelo AS veiculo_modelo,
                veiculos.placa AS veiculo_placa,
                cliente.nome AS cliente_nome
            FROM agendamento
            LEFT JOIN veiculos ON agendamento.id_veiculo = veiculos.id_veiculo
            LEFT JOIN cliente ON veiculos.id_cliente = cliente.id_cliente
            WHERE agendamento.id_agendamento = ?
        `;
        const [rows] = await conn.query(cmd, [id]);

        if (rows.length === 0) {
            return res.redirect('/agendamento/lista');
        }

        res.render('agendamentos/apagar.ejs', {
            dado: rows[0],
            usuario: req.session.usuario
        });
    } catch (err) {
        console.error('ERRO AO CARREGAR EXCLUSÃO DE AGENDAMENTO:', err);
        res.redirect('/agendamento/lista');
    }
});

APP.post('/agendamento/apagar', verificarLogin, async (req, res) => {
    try {
        const { id } = req.body;
        await conn.query('DELETE FROM agendamento WHERE id_agendamento = ?', [id]);
        res.redirect('/agendamento/lista');
    } catch (err) {
        console.error('ERRO AO APAGAR AGENDAMENTO:', err);
        res.status(500).send('Erro ao apagar agendamento.');
    }
});
//=======================================
//INICIALIZAÇÃO DO SERVIDOR
//=======================================
APP.listen(3000, () => {
    console.log('Servidor rodando em http://localhost:3000');
});

APP.get('/', verificarLogin, (req, res) => {
    res.render('home.ejs', { usuario: req.session.usuario });
});