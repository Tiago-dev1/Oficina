# Sistema de Gestão para Oficina Mecânica

![Status](https://img.shields.io/badge/status-em%20constru%C3%A7%C3%A3o-yellow)
![Node.js](https://img.shields.io/badge/Node.js-CommonJS-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.3.0-000000?logo=express&logoColor=white)
![EJS](https://img.shields.io/badge/EJS-7.0.2-B4CA65)
![MySQL](https://img.shields.io/badge/MySQL%20%2F%20MariaDB-mysql2-4479A1?logo=mysql&logoColor=white)

Projeto acadêmico em desenvolvimento para o gerenciamento de uma **Oficina Mecânica**, com foco no controle de usuários, clientes (com proteção de CPF alinhada à LGPD), veículos e agendamentos de serviços.

> **Aviso:** Este é um projeto acadêmico em construção. Algumas telas e rotas ainda estão sendo implementadas ao longo do desenvolvimento.

---

## Índice

- [Status do Projeto](#status-do-projeto)
- [Tecnologias e Bibliotecas Instaladas](#tecnologias-e-bibliotecas-instaladas)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Pré-requisitos](#pré-requisitos)
- [Como Clonar, Instalar e Executar](#como-clonar-instalar-e-executar)
- [Banco de Dados e Dump SQL](#banco-de-dados-e-dump-sql)
- [Fluxo para Continuar o Desenvolvimento](#fluxo-para-continuar-o-desenvolvimento)
- [Observações de Segurança (Ambiente Acadêmico)](#observações-de-segurança-ambiente-acadêmico)

---

## Status do Projeto

### Já implementado
- Autenticação de usuários: login (`GET/POST /login`), cadastro (`POST /cadastrar`) e logout (`GET /logout`).
- Controle de acesso por sessão (`express-session`) com expiração de **30 minutos** e middleware `verificarLogin`.
- Criptografia de senhas com `bcryptjs` antes de salvar no banco de dados.
- Painel principal (`GET /`) protegido por login com atalhos para os módulos do sistema.
- Funções utilitárias de criptografia e descriptografia de CPF com **AES-256-CBC** (`criptografarCPF` e `descriptografarCPF` em `app.js`).
- Estrutura inicial do banco de dados `oficina_db` (`database/oficina_db.sql`).

### Em construção
- Módulo de **Clientes** (`views/clientes/` — listagem, cadastro e edição com CPF criptografado).
- Módulo de **Veículos** (`views/veiculos/` — listagem, cadastro e vínculo com o proprietário).
- Módulo de **Agendamentos** (`views/agendamentos/` — criação, listagem e atualização de datas/serviços).
- Rotas CRUD no arquivo `app.js` para integrar os módulos de clientes, veículos e agendamentos.

---

## Tecnologias e Bibliotecas Instaladas

As dependências do projeto estão declaradas no arquivo `package.json`:

### Dependências de Produção (`dependencies`)

| Biblioteca | Versão (`package.json`) | Finalidade Geral | Como é usada neste projeto |
| :--- | :--- | :--- | :--- |
| **`express`** | `^5.3.0` | Framework web minimalista para Node.js. | Cria o servidor HTTP na porta `3000`, serve arquivos estáticos da pasta `public/`, processa formulários (`express.urlencoded`) e JSON (`express.json`), e gerencia as rotas (`/login`, `/cadastrar`, `/logout`, `/`). |
| **`ejs`** | `^7.0.2` | Motor de templates (*Embedded JavaScript*) para gerar HTML dinâmico no servidor. | Configurado como `view engine` (`./views`) em `app.js` para renderizar as telas `login.ejs`, `home.ejs` e as futuras páginas de clientes, veículos e agendamentos. |
| **`mysql2`** | `^3.24.6` | Driver cliente de MySQL/MariaDB para Node.js com suporte a *Promises*. | Importado via `mysql2/promise` para criar o pool de conexões (`mysql.createPool`) com o banco `oficina_db` e executar queries SQL assíncronas (`await conn.query(...)`). |
| **`express-session`** | `^1.19.0` | Middleware para gerenciamento de sessões de usuário no Express. | Mantém o usuário autenticado em `req.session.usuario` após o login, com cookie configurado para expirar em 30 minutos (`maxAge: 30 * 60 * 1000`). |
| **`bcryptjs`** | `^3.0.3` | Biblioteca em JavaScript para geração e validação de hashes de senha (*bcrypt*). | Gera o hash da senha no cadastro (`bcrypt.hashSync(senha, 10)`) e valida a senha informada no login (`bcrypt.compareSync(senha, rows[0].senha)`). |

### Dependência de Desenvolvimento (`devDependencies`)

| Biblioteca | Versão (`package.json`) | Finalidade Geral | Como é usada neste projeto |
| :--- | :--- | :--- | :--- |
| **`nodemon`** | `^3.1.14` | Utilitário que monitora alterações nos arquivos e reinicia o servidor automaticamente. | Executado através do script `npm run dev` (`nodemon app.js`) para agilizar os testes durante o desenvolvimento. |

### Módulos Nativos do Node.js Utilizados

| Módulo | Como é usado neste projeto |
| :--- | :--- |
| **`crypto`** | Usado em `app.js` para criptografar e descriptografar o CPF dos clientes usando o algoritmo `aes-256-cbc` e derivação de chave com `crypto.scryptSync`. |

---

## Estrutura do Projeto

```text
Sistema_oficina/
├── database/
│   └── oficina_db.sql          # Dump SQL com estrutura e dados iniciais do banco oficina_db
├── public/
│   └── css/
│       └── style.css           # Folha de estilos das páginas do sistema
├── views/
│   ├── agendamentos/
│   │   ├── criar.ejs           # (Em construção) Formulário de agendamento
│   │   └── lista.ejs           # (Em construção) Listagem de agendamentos
│   ├── clientes/
│   │   ├── criar.ejs           # (Em construção) Cadastro de cliente
│   │   ├── editar.ejs          # (Em construção) Edição de cliente
│   │   └── lista.ejs           # (Em construção) Listagem de clientes
│   ├── veiculos/
│   │   ├── criar.ejs           # (Em construção) Cadastro de veículo
│   │   └── listar.ejs          # (Em construção) Listagem de veículos
│   ├── home.ejs                # Painel principal autenticado
│   └── login.ejs               # Tela de login e cadastro de usuário
├── .gitignore                  # Ignora node_modules/ no controle de versão
├── app.js                      # Arquivo principal da aplicação (Express, banco, sessão e rotas)
├── package.json                # Metadados, scripts e dependências do projeto
├── package-lock.json           # Versões exatas das dependências instaladas
└── README.md                   # Documentação do projeto
```

---

## Pré-requisitos

Antes de começar, instale na sua máquina:

1. **[Git](https://git-scm.com/)** — para clonar o repositório e enviar/baixar atualizações.
2. **[Node.js (LTS)](https://nodejs.org/)** — inclui o `npm` (gerenciador de pacotes).
3. **MySQL ou MariaDB** — pode ser instalado diretamente ou via pacotes como **XAMPP**, **Laragon** ou **WAMP** (o dump atual foi exportado a partir do MariaDB 10.4 com HeidiSQL).

Para conferir se Git e Node.js estão instalados, execute no terminal:

```bash
git --version
node -v
npm -v
```

---

## Como Clonar, Instalar e Executar

### 1. Clonar o repositório

Escolha uma pasta no seu computador, abra o terminal (PowerShell, CMD ou Git Bash) e execute:

```bash
git clone https://github.com/andersonrmgomes/Sistema_oficina.git
```

Em seguida, entre na pasta criada pelo Git:

```bash
cd Sistema_oficina
```

> **O que esses comandos fazem?**
> - `git clone <url>` baixa uma cópia completa do projeto e do histórico de commits do GitHub para o seu computador.
> - `cd Sistema_oficina` muda o diretório atual do terminal para dentro da pasta do projeto.

### 2. Instalar as dependências

Dentro da pasta do projeto, execute:

```bash
npm install
```

> **O que esse comando faz?**
> O `npm install` lê o `package.json` e o `package-lock.json` e baixa automaticamente todas as bibliotecas (`express`, `ejs`, `mysql2`, `express-session`, `bcryptjs` e `nodemon`) para a pasta `node_modules/`.
> *(A pasta `node_modules/` não fica salva no GitHub por estar no `.gitignore`, por isso esse passo é obrigatório ao clonar o projeto em uma máquina nova.)*

### 3. Configurar e importar o banco de dados

1. Certifique-se de que o serviço do **MySQL / MariaDB** esteja iniciado (por exemplo, ligando o módulo **MySQL** no painel do XAMPP).
2. Importe o dump `database/oficina_db.sql` (veja as opções detalhadas na seção [Banco de Dados e Dump SQL](#banco-de-dados-e-dump-sql)).
3. Confira a configuração de conexão em `app.js`:

```javascript
const conn = mysql.createPool({
  database: 'oficina_db',
  user: 'root',
  password: '',
  host: 'localhost'
});
```

Se o seu MySQL utilizar senha para o usuário `root` (ou outro usuário), ajuste o campo `password` e/ou `user` no `app.js`.

### 4. Iniciar o servidor

- **Modo desenvolvimento** (recomendado — reinicia automaticamente ao salvar alterações):

  ```bash
  npm run dev
  ```

- **Modo padrão**:

  ```bash
  npm start
  ```

Quando aparecer no terminal:

```text
Servidor rodando em http://localhost:3000
```

Abra o navegador e acesse: **[http://localhost:3000](http://localhost:3000)** (você será redirecionado para `/login`).

---

## Banco de Dados e Dump SQL

O arquivo `database/oficina_db.sql` contém o script completo para recriar o banco `oficina_db` (`DROP DATABASE` / `CREATE DATABASE` / `CREATE TABLE` e registros iniciais de usuários).

### Estrutura das tabelas

- `usuario` (`id_usuario`, `nome`, `email`, `senha`)
- `cliente` (`id_cliente`, `nome`, `cpf`, `telefone`, `email`)
- `veiculo` (`id_veiculo`, `placa`, `id_cliente`, `marca`, `modelo`, `ano`)
- `agendamento` (`id_agendamento`, `data_agendamento`, `servico`, `id_veiculo`)

### Como restaurar o dump

#### Opção A — Via interface gráfica (HeidiSQL / phpMyAdmin / MySQL Workbench)
1. Conecte-se ao seu servidor MySQL/MariaDB local.
2. Abra o arquivo `database/oficina_db.sql` (no HeidiSQL: **Arquivo > Carregar arquivo SQL...**; no phpMyAdmin: aba **Importar**).
3. Execute o script. O banco `oficina_db` e todas as tabelas serão criados automaticamente.

#### Opção B — Via terminal

- **Git Bash / Linux / macOS / CMD:**
  ```bash
  mysql -u root -p < database/oficina_db.sql
  ```

- **Windows PowerShell:**
  ```powershell
  Get-Content database/oficina_db.sql | mysql -u root -p
  ```

*(Se o usuário `root` não tiver senha no seu ambiente local, remova a flag `-p` ou apenas pressione `Enter` quando pedir a senha.)*

> **Atenção:** O script executa `DROP DATABASE IF EXISTS oficina_db;` antes de recriar o banco. Caso já possua dados próprios que não deseja perder, faça um backup antes de importar.

---

## Fluxo para Continuar o Desenvolvimento

Ao retomar o trabalho no projeto no dia a dia:

1. **Atualizar seu repositório local** antes de começar a codar:
   ```bash
   git pull origin main
   ```
2. **Rodar em modo de desenvolvimento:**
   ```bash
   npm run dev
   ```
3. **Salvar e enviar suas alterações para o GitHub:**
   ```bash
   git status
   git add .
   git commit -m "feat: descreva o que foi implementado"
   git push origin main
   ```

*(Caso o branch principal seja `master` em vez de `main`, substitua `main` pelo nome do branch retornado por `git branch`.)*

---

## Observações de Segurança (Ambiente Acadêmico)

- As credenciais do banco (`user: 'root'`, `password: ''`) e a chave secreta de sessão/criptografia em `app.js` estão definidas diretamente no código para facilitar os testes em ambiente acadêmico local.
- Em projetos em produção, recomenda-se mover essas informações para variáveis de ambiente (por exemplo, utilizando a biblioteca `dotenv` e um arquivo `.env` incluído no `.gitignore`).
