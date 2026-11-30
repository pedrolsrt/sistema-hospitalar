// Chamadas à API usadas por todas as telas. Os erros chegam no formato ProblemDetail e viram uma mensagem
// pronta para mostrar ao usuário. Também guarda a normalização de texto usada nas buscas das telas.
var Api = (function () {
	'use strict';

	// Envios (tudo que não é GET) ainda sem resposta, por método, endereço e corpo.
	var enviosEmAndamento = new Map();

	// Um envio idêntico a outro que ainda não terminou, como num clique duplo, não é disparado de novo: quem
	// chamou recebe o resultado do primeiro.
	function requisitar(url, opcoes) {
		var metodo = (opcoes && opcoes.method) || 'GET';
		if (metodo === 'GET') {
			return chamar(url, opcoes);
		}

		var chave = metodo + ' ' + url + ' ' + (opcoes.body || '');
		if (!enviosEmAndamento.has(chave)) {
			enviosEmAndamento.set(chave, chamar(url, opcoes).finally(function () {
				enviosEmAndamento.delete(chave);
			}));
		}
		return enviosEmAndamento.get(chave);
	}

	async function chamar(url, opcoes) {
		var resposta;
		try {
			resposta = await fetch(url, Object.assign({
				headers: { 'Content-Type': 'application/json' }
			}, opcoes || {}));
		} catch (erro) {
			throw new Error('Não foi possível conectar à API. Verifique se o servidor está disponível.');
		}

		if (!resposta.ok) {
			var texto = await resposta.text();
			var problema;
			try {
				problema = texto ? JSON.parse(texto) : {};
			} catch (erroDeParse) {
				throw new Error('A API respondeu com erro (' + resposta.status + ').');
			}
			// Nos erros de validação, cada mensagem já diz qual é o campo.
			var mensagensCampos = Array.isArray(problema.campos)
				? problema.campos.map(function (campo) {
					return campo.mensagem;
				})
				: [];
			throw new Error(mensagensCampos.length
				? mensagensCampos.join(' ')
				: problema.detail || problema.title || 'A API respondeu com erro (' + resposta.status + ').');
		}

		return resposta.status === 204 ? null : resposta.json();
	}

	// Texto para comparar em buscas, sem diferenciar maiúsculas e acentos.
	function normalizar(texto) {
		return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
	}

	return { requisitar: requisitar, normalizar: normalizar };
})();
