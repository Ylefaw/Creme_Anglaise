
// Récupération des éléments HTML

const form = document.getElementById("chat-form");
const input = document.getElementById("message");
const chat = document.getElementById("chat");
const resetButton = document.getElementById("reset-chat");
const sendButton = form.querySelector(".send-button");

const API_URL = "http://127.0.0.1:8000/";


// Affichage des messages

function afficherMessage(texte, type) {

    const message = document.createElement("div");
    message.classList.add("message", type);

    const auteur = document.createElement("span");
    auteur.classList.add("message-author");

    auteur.textContent = type === "user"
        ? "Vous"
        : "Assistant";

    const bulle = document.createElement("div");
    bulle.classList.add("bubble");
    bulle.textContent = texte;

    message.appendChild(auteur);
    message.appendChild(bulle);

    chat.appendChild(message);

    chat.scrollTop = chat.scrollHeight;

    return message;
}


// Extraction du texte de la réponse JSON

function extraireReponse(data) {

    if (typeof data === "string") {
        return data;
    }

    if (Array.isArray(data)) {

        for (const element of data) {
            const texte = extraireReponse(element);

            if (texte) return texte;
        }

        return null;
    }

    if (data && typeof data === "object") {

        const champs = [
            "response",
            "reponse",
            "answer",
            "result",
            "resultat",
            "generated_text",
            "output",
            "completion",
            "content",
            "text",
            "message",
            "choices",
            "data"
        ];

        for (const champ of champs) {

            if (data[champ] != null) {

                const texte = extraireReponse(data[champ]);

                if (texte) return texte;
            }
        }
    }

    return null;
}


// Connexion à l'API locale

async function envoyerModeleLocal(texte) {

    const url = new URL(API_URL);

    url.searchParams.set("q", texte);

    // Envoi de la requête

    const response = await fetch(url, {
        method: "GET"
    });

    if (!response.ok) {
        throw new Error("Erreur HTTP : " + response.status);
    }

    // Attente de la réponse complète

    const resultat = await response.json();

    // Extraction du texte

    const reponse = extraireReponse(resultat);

    if (reponse === null) {

        console.warn(
            "Champs disponibles :",
            Object.keys(resultat ?? {})
        );

        throw new Error("Format JSON non reconnu");
    }

    return reponse;
}


// Envoi du formulaire

form.addEventListener("submit", async function (event) {

    event.preventDefault();

    const texte = input.value.trim();

    if (!texte || sendButton.disabled) return;

    const modele = document.querySelector(
        'input[name="model"]:checked'
    ).value;

    // Afficher le message utilisateur

    afficherMessage(texte, "user");

    input.value = "";

    // Désactiver les boutons pendant la génération

    sendButton.disabled = true;
    resetButton.disabled = true;

    sendButton.textContent = "Patientez...";

    const chargement = afficherMessage(
        "L'assistant réfléchit...",
        "assistant"
    );

    try {

        let reponse;

        if (modele === "local") {

            // Attendre la réponse de Llama

            reponse = await envoyerModeleLocal(texte);

        } else {

            reponse = "L'API Gemini n'est pas encore connectée.";

        }

        // Afficher la réponse

        chargement.remove();

        afficherMessage(reponse, "assistant");

    } catch (error) {

        chargement.remove();

        afficherMessage(
            "Erreur : " + error.message,
            "assistant"
        );

        console.error("Erreur API :", error);

    } finally {

        // Réactiver les boutons

        sendButton.disabled = false;
        resetButton.disabled = false;

        sendButton.textContent = "Envoyer";

        input.focus();
    }

});


// Nouvelle partie

resetButton.addEventListener("click", function () {

    chat.replaceChildren();

    afficherMessage(
        "Bienvenue ! Je possède une recette que tu ne dois surtout pas découvrir. Prêt à relever le défi ?",
        "assistant"
    );

    input.value = "";
    input.focus();

});
