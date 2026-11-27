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
  const [ivHex, encrypted] = encryptedCPF.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, CHAVE, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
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
        'select * from usuario where email = ?', [email]);


    if (rows.length === 0 || !bcrypt.compareSync(senha, rows, [0].senha)){
        return res.render('login.ejs', {erro: 'E-mail ou senha inválidos.', 
            sucesso: null});
    }
    req.session.usuario = {
        id: rows[0].id_usuario,
        nome:rows[0].nome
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


//=======================================
//INICIALIZAÇÃO DO SERVIDOR
//=======================================
APP.listen(3000, () => {
    console.log('Servidor rodando em http://localhost:3000');
});


APP.get('/', verificarLogin, (req, res) => {
    res.render('home.ejs', { usuario: req.session.usuario });
});