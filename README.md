# WattStatus

**Plataforma web de monitoramento, análise e gestão do consumo de energia elétrica.**

O WattStatus transforma informações sobre aparelhos elétricos, hábitos de utilização e dispositivos inteligentes em indicadores de consumo e custo, auxiliando residências e empresas na compreensão de seus gastos energéticos e na tomada de decisões mais conscientes.

> **Consumo → Custo → Decisão**

[![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Linguagem-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Banco_de_dados-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Netlify](https://img.shields.io/badge/Netlify-Hospedagem-00C7B7?logo=netlify&logoColor=white)](https://www.netlify.com/)

**[Acessar WattStatus](https://wattstatus.netlify.app/)**

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Funcionalidades](#funcionalidades)
- [Como funciona](#como-funciona)
- [Arquitetura](#arquitetura)
- [Tecnologias utilizadas](#tecnologias-utilizadas)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Execução local](#execução-local)
- [Testes e qualidade](#testes-e-qualidade)
- [Segurança e privacidade](#segurança-e-privacidade)
- [Fontes de dados energéticos](#fontes-de-dados-energéticos)
- [Tarifas de energia e atualização automática](#tarifas-de-energia-e-atualização-automática)

## Sobre o projeto

A conta de energia elétrica apresenta o gasto consolidado de um imóvel, mas nem sempre permite identificar quais aparelhos e hábitos contribuem para esse valor. Essa dificuldade limita a capacidade de planejar o consumo e identificar oportunidades de economia.

O WattStatus foi desenvolvido para reunir essas informações em uma plataforma de gerenciamento energético, combinando estimativas de consumo, dados de dispositivos compatíveis, visualizações interativas e recursos de análise.

A proposta é facilitar o acesso a informações energéticas sem exigir conhecimentos técnicos avançados do usuário.

## Funcionalidades

| Módulo | Descrição |
| --- | --- |
| Dashboard | Indicadores, gráficos e informações consolidadas de consumo e custo energético. |
| Calculadora | Estimativa de consumo e custo dos aparelhos conforme suas características e condições de uso. |
| Aparelhos | Cadastro, edição, exclusão e organização de equipamentos elétricos. |
| Biblioteca de aparelhos | Pesquisa e seleção de marcas, modelos e perfis energéticos, reduzindo o preenchimento manual de dados técnicos. |
| Imóveis e ambientes | Organização de imóveis, pavimentos, cômodos e aparelhos associados. |
| Living Energy | Visualização espacial dos ambientes e equipamentos para apoiar a compreensão do consumo por local. |
| Simulação por ambiente | Projeção do consumo de vários aparelhos em diferentes cenários, sem alterar os registros originais. |
| Tarifas regionais | Seleção de referências tarifárias conforme a localização autorizada, com possibilidade de personalização. |
| SmartThings | Integração com dispositivos Samsung SmartThings para consulta de estados, medições energéticas e controle remoto, quando suportados. |
| Tuya | Integração com dispositivos compatíveis para consulta de estados, medições e comandos de energia, conforme as capacidades de cada aparelho e a configuração do serviço. |
| Histórico energético | Acompanhamento da evolução do consumo, distinguindo estimativas de medições disponíveis. |
| Relatórios | Consulta de informações por período e exportação de relatórios em PDF. |
| WattStatus AI | Apoio à interpretação dos dados, identificação de padrões e elaboração de recomendações energéticas. |
| Conta e preferências | Cadastro, autenticação e gerenciamento das configurações individuais. |

## Como funciona

1. O usuário cria uma conta e acessa a plataforma.
2. Configura a tarifa de energia, utilizando uma referência regional ou um valor personalizado.
3. Adiciona aparelhos pela biblioteca, por cadastro manual ou por integração com dispositivos compatíveis.
4. Organiza os equipamentos em imóveis e ambientes e informa seus hábitos de utilização, quando necessário.
5. Acompanha indicadores, consulta o histórico, simula diferentes cenários e gera relatórios.

### Consumo e custo energético

Os cálculos consideram as características de cada aparelho e os dados disponíveis. Dependendo do equipamento, o sistema pode utilizar potência e tempo de uso, referências de consumo por período, consumo por ciclo ou medições energéticas de dispositivos conectados.

Para uma estimativa simples baseada em potência e tempo:

```text
Consumo (kWh) = potência (W) × tempo de uso (h) / 1000
Custo (R$) = consumo (kWh) × tarifa (R$/kWh)
```

A biblioteca utiliza informações técnicas provenientes de referências públicas de eficiência energética, dados de fabricantes e perfis genéricos identificados. A origem dos dados é relevante para interpretar o resultado; referências de ensaio e estimativas não são equivalentes a medições reais.

### Simulações

O usuário pode avaliar situações hipotéticas, como aumentar ou reduzir o tempo de utilização de determinados equipamentos em um cômodo. As simulações permitem comparar cenários sem modificar o cadastro original dos imóveis e aparelhos.

### Internet das Coisas e inteligência artificial

As integrações SmartThings e Tuya utilizam informações de dispositivos autorizados e compatíveis. A disponibilidade de medições e comandos depende das capacidades de cada equipamento.

O WattStatus AI utiliza informações energéticas disponíveis para auxiliar na compreensão do consumo e no planejamento de possíveis mudanças de comportamento. Suas recomendações são complementares aos indicadores do sistema.

## Arquitetura

O projeto utiliza uma arquitetura Full Stack modular, com separação entre apresentação, regras de negócio, persistência e integrações externas. O frontend comunica-se com o backend por meio de uma API REST.

```mermaid
flowchart TD
    U[Usuário] --> F[Frontend web]
    F -->|API REST| B[Backend]
    B --> D[(Banco de dados)]
    B --> I[Integrações externas]
```

| Camada | Responsabilidade |
| --- | --- |
| Frontend | Interface, navegação, formulários, dashboards e visualizações. |
| Backend | Processamento das regras de negócio, validação e gerenciamento das operações do sistema. |
| Persistência | Armazenamento e recuperação das informações da aplicação. |
| Integrações | Comunicação com serviços externos e dispositivos compatíveis. |

A aplicação utiliza MongoDB como banco de dados principal e Netlify para hospedagem e execução dos serviços publicados.

## Tecnologias utilizadas

| Área | Tecnologias |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router |
| Interface | Tailwind CSS, shadcn/ui |
| Gráficos e relatórios | Recharts, jsPDF |
| Backend | Node.js, Express, TypeScript |
| Validação | Zod |
| Banco de dados | MongoDB |
| Hospedagem | Netlify |
| Versionamento | Git e GitHub |

## Estrutura do projeto

Organização simplificada do repositório:

```text
wattstatus_code/
├── src/            # Aplicação frontend
├── public/         # Recursos estáticos
├── backend/       # API e serviços da aplicação
├── package.json    # Dependências e scripts
└── README.md       # Documentação pública
```

## Execução local

### Pré-requisitos

- Git e npm.
- Node.js 22.12 ou posterior em uma versão LTS. A execução foi verificada com Node.js 24 e npm 11.
- MongoDB em ambiente local ou de desenvolvimento.
- Configurações de ambiente e credenciais de teste autorizadas, conforme os recursos que serão utilizados.

### 1. Clonar o repositório e instalar as dependências

```bash
git clone https://github.com/Jfelipevilela/wattstatus_code.git
cd wattstatus_code
npm ci
npm ci --prefix backend
```

### 2. Configurar o ambiente

Copie [`backend/.env.example`](backend/.env.example) para `backend/.env`. Defina `MONGO_URL` e `MONGO_DB_NAME` para um banco de desenvolvimento acessível e mantenha `NODE_ENV=development`. O backend precisa conectar ao MongoDB antes de aceitar requisições.

O frontend usa o proxy do Vite para encaminhar `/api` e `/health` a `http://localhost:4000`. Use [`.env.example`](.env.example) como referência se precisar configurar `VITE_API_BASE_URL` para outro endereço.

Utilize exclusivamente um banco de desenvolvimento e credenciais próprias de teste. A configuração de produção não é necessária para a avaliação acadêmica.

### 3. Iniciar o backend

Em um terminal, na raiz do projeto:

```bash
npm run dev --prefix backend
```

### 4. Iniciar o frontend

Em outro terminal, na raiz do projeto:

```bash
npm run dev
```

Acesse `http://localhost:8080`, ou o endereço exibido pelo Vite se a porta estiver ocupada. Nesse caso, inclua a origem exibida em `APP_ORIGINS` no backend. Com os dois servidores em execução nas portas padrão, o endereço `http://localhost:8080/health` deve retornar um JSON com `"status": "ok"`.

Alguns recursos dependem da configuração de serviços externos ou da disponibilidade de aparelhos compatíveis. Para a avaliação, também é possível acessar a [aplicação publicada](https://wattstatus.netlify.app/).

## Testes e qualidade

O desenvolvimento contempla testes automatizados, verificações de código, validação de regras de negócio e testes de integração. A qualidade do sistema é avaliada por meio de verificações realizadas no ambiente correspondente.

Comandos principais de validação local:

```bash
# Frontend
npm test
npm run lint
npm run build

# Backend
npm test --prefix backend
npm run build --prefix backend
```

Os resultados dependem da revisão do código e do ambiente utilizado. Testes automatizados não substituem a validação das integrações e dos dispositivos físicos.

A suíte do backend abre conexões HTTP locais. Confira os totais de testes aprovados, com falha e pulados ao final. Para habilitar os testes condicionais de persistência, defina `TEST_MONGO_URL` com um MongoDB descartável. Os testes de tarifas com MongoDB real usam `TEST_TARIFF_MONGO_PORT` e exigem uma instância isolada em uma porta local diferente de 27017.

## Segurança e privacidade

O WattStatus adota mecanismos de autenticação, autorização, validação de dados e proteção das informações associadas às contas dos usuários. O acesso aos dados de localização e dispositivos integrados depende das permissões aplicáveis.

Para o desenvolvimento e a avaliação do sistema:

- Utilize ambientes de teste separados da produção.
- Nunca publique senhas, tokens, chaves de API, arquivos de configuração privados ou dados pessoais.
- Não utilize informações reais de terceiros em demonstrações e testes sem autorização.
- Comunique eventuais problemas de segurança de forma reservada à equipe responsável, evitando divulgar detalhes sensíveis em issues públicas.

A documentação pública não apresenta credenciais ou configurações privadas de infraestrutura. Os controles técnicos não constituem, isoladamente, uma certificação de segurança ou conformidade jurídica integral.

## Fontes de dados energéticos

O WattStatus utiliza informações provenientes de fontes públicas e referências técnicas confiáveis para disponibilizar dados de consumo e eficiência energética de diferentes aparelhos, marcas e modelos.

### Principais fontes

| Fonte | Região | Finalidade |
| --- | --- | --- |
| [PBE / Inmetro](https://www.gov.br/inmetro/pt-br/assuntos/regulamentacao/avaliacao-da-conformidade/programa-brasileiro-de-etiquetagem) | Brasil | Dados de eficiência energética e consumo de equipamentos. |
| [ENERGY STAR](https://www.energystar.gov/) | Estados Unidos | Informações técnicas e referências de eficiência energética de produtos certificados. |
| [EPREL](https://eprel.ec.europa.eu/) | União Europeia | Informações técnicas e dados de etiquetagem energética de equipamentos. |
| Fabricantes | Internacional | Especificações técnicas e informações complementares dos aparelhos. |
| WattStatus | Geral | Perfis energéticos genéricos para equipamentos sem referência específica disponível. |

Os dados são organizados considerando a procedência, a região,
as características técnicas e as particularidades de cada equipamento.

A biblioteca consulta os registros importados para a coleção `device_catalog`
do MongoDB. Para oferecer resultados em um banco novo, é preciso populá-la
por importação administrativa. O sincronizador remoto atual tem fontes
ENERGY STAR cadastradas. O importador também aceita dados preparados de outros
provedores da tabela.

A plataforma utiliza essas informações para facilitar o cadastro de
aparelhos e selecionar métodos de cálculo adequados, reduzindo a
necessidade de preenchimento manual de especificações técnicas.

Referências internacionais são identificadas conforme sua região de
origem, considerando possíveis diferenças entre modelos, variantes
e padrões de eficiência energética.

As estimativas de consumo são diferenciadas das medições reais
obtidas por dispositivos inteligentes compatíveis.


## Tarifas de energia e atualização automática

O WattStatus utiliza dados oficiais da
[Agência Nacional de Energia Elétrica (ANEEL)](https://www.gov.br/aneel/pt-br)
como referência para as tarifas regionais de energia elétrica no Brasil.

Com autorização de localização, a plataforma pode sugerir uma referência
por estado. Ao adicionar um aparelho, a consulta automática de tarifa oficial
por distribuidora cobre Amapá e Distrito Federal. Em outras UFs, a tarifa
oficial pode ser consultada pelo CNPJ da distribuidora que consta na fatura.
O usuário também pode informar manualmente o valor da própria conta.

### Sincronização automática

O projeto inclui uma função agendada do Netlify para consultar diariamente
a base oficial da ANEEL. A execução depende da publicação da função e da
configuração de `TARIFF_SYNC_ENABLED=true`, `TARIFF_SYNC_MONGO_URL` e
`MONGO_DB_NAME` no ambiente da função. As credenciais ficam no ambiente do
Netlify.

Quando são identificadas novas publicações ou alterações tarifárias,
os dados são validados e atualizados na base da aplicação,
respeitando os respectivos períodos de vigência.

Esse processo permite:

- Manter as referências tarifárias atualizadas automaticamente.
- Considerar reajustes e revisões publicados pela ANEEL.
- Respeitar os períodos de vigência das tarifas.
- Evitar atualizações e duplicações desnecessárias.
- Preservar as informações existentes em caso de indisponibilidade
  temporária da fonte externa.
- Manter as tarifas personalizadas pelos usuários.
- Disponibilizar referências atualizadas sem depender de consultas
  externas durante a utilização normal da plataforma.

**Fonte oficial:**
[ANEEL — Tarifas de aplicação das distribuidoras de energia elétrica](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica)

> Os valores tarifários são utilizados como referência para estimativas
> financeiras. O custo final da fatura de energia pode variar conforme
> tributos, bandeiras tarifárias, encargos e demais componentes
> aplicáveis ao consumidor.
