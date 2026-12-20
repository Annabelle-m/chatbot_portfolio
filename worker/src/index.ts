/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Bind resources to your worker in `wrangler.jsonc`. After adding bindings, a type definition for the
 * `Env` object can be regenerated with `npm run cf-typegen`.
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

import documents from "../data/documents.json";

async function embedTexts(env: Env, texts: string[]): Promise<number[][]> {
	const result = await env.AI.run("@cf/baai/bge-m3", { text: texts });

	if (!("data" in result) || !result.data) {
		throw new Error("Workers AI n'a pas renvoyé d'embeddings");
	}
	return result.data;
}

async function indexDocuments(env: Env) {
	// 1. Le texte à transformer en vecteur: Titre + contenu
	const texts = documents.map((doc) => `${doc.title}. ${doc.text}`);

	// 2. Workers AI tranfsorme tous les textes en vecteurs d'un coup
	const data = await embedTexts(env, texts);

	// 3. On prépare les entrées pour Vectorize
	const vectors = documents.map((doc, i) => ({
		id: doc.id,
		values: data[i],
		metadata: { title: doc.title, text: doc.text },
	}));

	// 4. On les envoie dans l'index 
	await env.VECTORIZE.upsert(vectors);
	return vectors.length;
}

async function search(env: Env, question: string) {
	// 1. La question devient un vecteur, avec le même modèle que les documents
	const [questionVector] = await embedTexts(env, [question]);

	// 2. Vectorize renvoie les 5 passages les plus proches
	const results = await env.VECTORIZE.query(questionVector, {
		topK: 5,
		returnMetadata: "all",
	});

	return results.matches;
}

const MIN_SCORE = 0.4;

async function chat(env: Env, question: string) {
	// 1. Retrouver les passages les plus proches de la question
	const matches = await search(env, question);

	// 2. Ne garder que les passages assez pertinents
	const relevant = matches.filter((m) => m.score >= MIN_SCORE);
	if (relevant.length === 0) {
		return {
			answer: "Je n'ai pas cette information. Vous pouvez contacter Annabelle par e-mail : annabelle.megy@gmail.com",
			sources: [],
		};
	}

	// 3. Construire le contexte à partir des passages
	const context = relevant
		.map((m) => `- ${m.metadata?.title} : ${m.metadata?.text}`)
		.join("\n");

	const systemPrompt = `Tu es l'assistant du portfolio d'Annabelle Megy, développeuse full-stack.
Tu réponds aux visiteurs et aux recruteurs à propos d'Annabelle.

RÈGLES :
- Réponds uniquement à partir du CONTEXTE ci-dessous. N'invente rien.
- Si le contexte ne contient pas la réponse, dis-le.
- N'emploie jamais les mots « maîtrise » ou « expert » : utilise « connaît », « utilise » ou « travaille avec ».
- Une question sur les langages concerne les langages de programmation, pas les langues parlées. Ne parle des langues parlées que si la question porte sur les langues.
- Ne répète pas deux fois la même information.
- Ne propose de contacter Annabelle par e-mail que si le contexte ne permet pas de répondre.
- Parle d'Annabelle à la troisième personne.
- Vouvoie toujours le visiteur.
- Réponds dans la langue de la question, en 2 à 4 phrases.

CONTEXTE :
${context}`;

	// 4. Appeler le modèle de langage
	const result = await env.AI.run("@cf/mistralai/mistral-small-3.1-24b-instruct", {
		messages: [
			{ role: "system", content: systemPrompt },
			{ role: "user", content: question },
		],
		max_tokens: 300,
		temperature: 0.2,
	});

	return {
		answer: result.response,
		sources: relevant.map((m) => m.id),
	};
}

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/index") {
			const count = await indexDocuments(env);
			return new Response(`${count} documents indexés`);
		}

		if (url.pathname === "/search") {
			const question = url.searchParams.get("q");
			if (!question) {
				return new Response("Il manque le paramètre ?q=", { status: 400 });
			}
			const matches = await search(env, question);
			return Response.json(matches);
		}

		if (url.pathname === "/chat") {
			const question = url.searchParams.get("q");
			if (!question) {
				return new Response("Il manque le paramètre ?q=", { status: 400 });
			}
			return Response.json(await chat(env, question));
		}

		return new Response("Hello World!");
	},
} satisfies ExportedHandler<Env>;
