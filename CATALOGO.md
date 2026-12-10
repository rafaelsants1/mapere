# Catálogo de veículos da demo

Tabela `modelo_veiculo` (com os plugues em `modelo_veiculo_plugue`), conferida em 10/12/2026.

- **Potência máxima** é o pico de recarga em corrente contínua (DC), que define o carregador rápido que o carro aproveita.
- **Plugues:** os carros vendidos no Brasil usam Tipo 2 na recarga em corrente alternada (AC) e CCS2 na DC. A exceção é o JAC E-JS1, que usa GB/T nas duas.
- Os números vêm da imprensa e de bancos de dados de veículos elétricos, não das fichas oficiais de todas as marcas.
- **[A CONFIRMAR]** marca a linha em que as fontes divergem ou em que só achei dado de outro mercado.

## Carros (33)

Os 5 primeiros BYDs já estavam no banco (migração `04_seed_demo`). Os outros 28 entraram pela migração `06_catalogo_carros`.

| Marca | Modelo | Ano | kW | Plugues | Fonte | Nota |
|---|---|---|---|---|---|---|
| BYD | Dolphin | 2024 | 60 | CCS2, Tipo 2 | seed original | |
| BYD | Dolphin Mini | 2024 | 40 | CCS2, Tipo 2 | seed original | |
| BYD | Seal | 2024 | 150 | CCS2, Tipo 2 | seed original | |
| BYD | Yuan Plus | 2024 | 88 | CCS2, Tipo 2 | seed original | |
| BYD | Yuan Pro | 2024 | 85 | CCS2, Tipo 2 | seed original | |
| BYD | Sealion 7 | 2026 | 150 | CCS2, Tipo 2 | [BYD Brasil](https://www.byd.com/br/byd-Sealion-7-chega-ao-Brasil-com-performance-de-superesportivo) | |
| BMW | iX2 | 2026 | 130 | CCS2, Tipo 2 | [EV Database](https://ev-database.org/car/3460/BMW-iX2-eDrive20) | [A CONFIRMAR] dado europeu (eDrive20) |
| BMW | iX3 | 2026 | 400 | CCS2, Tipo 2 | [Mix Vale](https://www.mixvale.com.br/2026/10/02/bmw-ix3-chega-ao-brasil-com-autonomia-recorde-por-r-582-950/) | Garagem360 cita 250 kW |
| Chevrolet | Blazer EV | 2025 | 190 | CCS2, Tipo 2 | [Mecânica Online](https://mecanicaonline.com.br/2024/07/chevrolet-blazer-ev-inaugura-nova-era-de-veiculos-eletricos-no-brasil/) | versão RS |
| Chevrolet | Captiva EV | 2026 | 120 | CCS2, Tipo 2 | [Canal VE](https://canalve.com.br/ficha-tecnica/chevrolet/tudo-sobre-captiva-ev/) | |
| Chevrolet | Spark EUV | 2026 | 50 | CCS2, Tipo 2 | [Car Blog](https://www.car.blog.br/2025/09/chevrolet-spark-euv-chega-ao-brasil.html) | |
| GAC | Aion ES | 2026 | 68 | CCS2, Tipo 2 | [JK Carros](https://jkcarros.com.br/?p=31221) | [A CONFIRMAR] fontes vão de 60 a 75 kW |
| GAC | Aion UT | 2026 | 87 | CCS2, Tipo 2 | [TNH1](https://www.tnh1.com.br/noticia/nid/aion-ut-conheca-o-novo-eletrico-da-gac-que-encara-byd-dolphin-e-geely-ex2/) | versão Elite; Premium 64 kW (Autoentusiastas) |
| GAC | Aion V | 2026 | 180 | CCS2, Tipo 2 | [Conexão TO](https://conexaoto.com.br/2025/09/08/gac-aion-v-estreia-com-motor-de-204-cavalos-e-autonomia-de-389-quilometros) | |
| GAC | Aion Y | 2026 | 75 | CCS2, Tipo 2 | [Motor Agora](https://www.motoragora.com.br/?p=191729) | |
| Geely | EX2 | 2026 | 70 | CCS2, Tipo 2 | [Car Blog](https://www.car.blog.br/2025/11/novo-geely-ex2-eletrico-com-tracao.html) | |
| Geely | EX5 | 2026 | 100 | CCS2, Tipo 2 | [Autoo](https://www.autoo.com.br/geely-ex5-estreia-no-brasil-com-autonomia-de-413-km-veja-precos-e-detalhes/) | versão 100% elétrica |
| GWM | Ora 03 | 2026 | 60 | CCS2, Tipo 2 | [Revista Oeste](https://revistaoeste.com/variedades/gwm-ora-03-autonomia-real-em-km-e-desempenho-na-pratica/) | [A CONFIRMAR] GT BEV63 tem 80 kW |
| GWM | Ora 5 | 2026 | 120 | CCS2, Tipo 2 | [GWM Brasil](https://www.gwmmotors.com.br/pt/media-center/news/2026/gwm-lanca-o-ora-5-seu-primeiro-suv-100-eletrico-que-combina-espaco-tecnologia-e-autonomia-de-ate-435-km) | |
| JAC | E-JS1 | 2026 | 20 | GB/T | [Autoentusiastas](https://autoentusiastas.com.br/?p=196363), [O Mecânico](https://omecanico.com.br/raio-x-jac-e-js1/) | GB/T em AC e DC; adaptador CCS2 vendido à parte |
| Leapmotor | B10 | 2026 | 140 | CCS2, Tipo 2 | [Stellantis](https://www.media.stellantis.com/br-pt/download-model-document/520) | |
| Leapmotor | C10 | 2026 | 84 | CCS2, Tipo 2 | [ficha C10 BEV](https://carroscomcamanzi.com.br/wp-content/uploads/2025/11/Ficha-Tecnica-Leapmotor-C10-BEV-Eletrico.pdf) | versão elétrica (a REEV tem 65 kW) |
| MG | MG4 | 2026 | 140 | CCS2, Tipo 2 | [MG Brasil](https://mgmotoroficial.com.br/Ficha_Técnica_MG4-25_26.pdf) | bateria de 64 kWh |
| MG | S5 | 2026 | 139 | CCS2, Tipo 2 | [JK Carros](https://jkcarros.com.br/?p=14522) | [A CONFIRMAR] sites brasileiros citam 150 kW |
| Mini | Aceman SE | 2025 | 95 | CCS2, Tipo 2 | [Verificar Auto](https://verificarauto.com.br/carros-eletricos/mini-aceman/) | |
| Mini | Cooper SE | 2025 | 95 | CCS2, Tipo 2 | [EVKX](https://evkx.net/pt-br/models/mini/cooper/cooper_se/) | |
| Neta | Aya | 2024 | 45 | CCS2, Tipo 2 | [Autocango](https://autocango.com/zh/carspecs-detail/Neta-AYA-99BNN) | [A CONFIRMAR] a fonte não diz a unidade; 30 a 80% em 30 min |
| Omoda | E5 | 2027 | 130 | CCS2, Tipo 2 | [Autoo](https://www.autoo.com.br/omoda-e5-2027-preos-verses-ficha-tcnica-e-equipamentos/) | [A CONFIRMAR] Prestige; Elite 110; linha 2026 tinha 80 |
| Peugeot | e-208 | 2026 | 100 | CCS2, Tipo 2 | [EVKX](https://evkx.net/pt-br/models/peugeot/208/e-208_51_kwh/) | [A CONFIRMAR] dado europeu |
| Suzuki | e-Vitara | 2026 | 70 | CCS2, Tipo 2 | [Suzuki UK](https://cars.suzuki.co.uk/new-cars/e-vitara/range-and-charging/) | sites brasileiros citam 150 kW, que é o carregador, não o carro |
| Volvo | EC40 | 2026 | 205 | CCS2, Tipo 2 | [JK Carros](https://jkcarros.com.br/?p=17220) | versão Ultra AWD |
| Volvo | EX30 | 2026 | 153 | CCS2, Tipo 2 | [Revista Oeste](https://revistaoeste.com/variedades/volvo-ex30-quantos-km-faz-com-100-de-bateria/) | Volvo global cita 175 kW |
| Volvo | EX40 | 2026 | 200 | CCS2, Tipo 2 | [JK Carros](https://jkcarros.com.br/?p=16860) | |

## Duas rodas (0)

Critério combinado: só entra moto ou scooter que recarrega em posto (Tipo 2 ou CCS2). O enum `tipo_plugue` não tem tomada comum.

As 22 motos da lista recarregam na tomada, quase sempre com bateria removível, então nenhuma entrou. Exemplos:

- Super Soco TC Max: tomada de 220 V, cerca de 7 h ([Motor Agora](https://www.motoragora.com.br/?p=125135)).
- Watts W160S: bateria removível e bivolt ([A Revista](https://arevista.com.br/mercados/watts-w160s-chega-a-120-km-h-e-promete-autonomia-de-ate-180-km/)).
- Voltz EV1 Sport: tomada de 110 ou 220 V, cerca de 5 h ([Garagem360](https://garagem360.com.br/voltz-ev1-sport-2024)).
- Watts W125, Shineray SHE S e VMoto CPx: tomada comum ([Garagem360](https://garagem360.com.br/?p=284526), [Vrum](https://www.vrum.com.br/motos/moto-eletrica-10-mais-baratas-precos/), [AutoPapo](https://autopapo.com.br/Motos/principais-marcas-de-motos-eletricas-do-brasil/)).

Fora da lista, a BMW CE 04 aceita eletroposto AC com cabo Modo 3 e o carregador rápido opcional, de 6,9 kW ([BMW Motorrad](https://www.bmw-motorrad.ro/ro/models/urban_mobility/ce04/range-and-charging.html)). Não está confirmado que ela seja vendida no Brasil.
