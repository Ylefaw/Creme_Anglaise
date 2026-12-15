
// ==========================================
// RÉCUPÉRATION DES ÉLÉMENTS HTML
// ==========================================

const form = document.getElementById("chat-form");
const input = document.getElementById("message");
const chat = document.getElementById("chat");
const resetButton = document.getElementById("reset-chat");
const sendButton = form.querySelector(".send-button");

const API_URL = "http://127.0.0.1:8000/";


// ==========================================
// AFFICHAGE DES MESSAGES
// ==========================================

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

    // Défilement automatique
    chat.scrollTop = chat.scrollHeight;

    return message;
}


// ==========================================
// EXTRACTION DE LA RÉPONSE JSON
// ==========================================

function extraireReponse(data) {

    // Si la réponse est directement du texte
    if (typeof data === "string") {
        return data.trim() || null;
    }

    if (!data || typeof data !== "object") {
        return null;
    }

    // Si la réponse est un tableau
    if (Array.isArray(data)) {

        for (const element of data) {

            const texte = extraireReponse(element);

            if (texte) {
                return texte;
            }

        }

        return null;
    }

    // Propriétés possibles de la réponse API
    const champs = [
        "response",
        "reponse",
        "réponse",
        "answer",
        "result",
        "resultat",
        "résultat",
        "generated_text",
        "output",
        "output_text",
        "completion",
        "content",
        "text",
        "message",
        "assistant",
        "choices",
        "data"
    ];

    for (const champ of champs) {

        if (data[champ] != null) {

            const texte = extraireReponse(data[champ]);

            if (texte) {
                return texte;
            }

        }

    }

    return null;
}


// ==========================================
// CONNEXION AU MODÈLE LOCAL
// ==========================================

async function envoyerModeleLocal(texte) {

    const url = new URL(API_URL);

    url.searchParams.set("q", texte);

    // Envoi de la requête à FastAPI
    const response = await fetch(url, {
        method: "GET"
    });

    // Vérification de la réponse HTTP
    if (!response.ok) {
        throw new Error("Erreur HTTP : " + response.status);
    }

    // Attendre la réponse complète du modèle
    const resultat = await response.json();

    // Débogage dans la console
    console.log("Réponse complète de l'API :");
    console.log(JSON.stringify(resultat, null, 2));

    // Extraction du texte généré
    const reponse = extraireReponse(resultat);

    if (reponse === null) {

        console.error("Format JSON inconnu :", resultat);

        throw new Error(
            "Impossible de récupérer le texte de la réponse."
        );

    }

    return reponse;
}


// ==========================================
// ENVOI DU FORMULAIRE
// ==========================================

form.addEventListener("submit", async function (event) {

    event.preventDefault();

    const texte = input.value.trim();

    // Empêcher les messages vides ou les doubles envois
    if (!texte || sendButton.disabled) {
        return;
    }

    // Récupération du modèle sélectionné
    const modele = document.querySelector(
        'input[name="model"]:checked'
    ).value;

    // Afficher le message de l'utilisateur
    afficherMessage(texte, "user");

    // Vider le champ de saisie
    input.value = "";

    // Désactiver les boutons
    sendButton.disabled = true;
    resetButton.disabled = true;

    sendButton.textContent = "Patientez...";

    // Message de chargement
    const chargement = afficherMessage(
        "L'assistant réfléchit...",
        "assistant"
    );

    try {

        let reponse;

        // Choix du modèle
        if (modele === "local") {

            // Attendre la réponse complète de Llama
            reponse = await envoyerModeleLocal(texte);

        } else {

            reponse = "L'API Gemini n'est pas encore connectée.";

        }

        // Supprimer le message de chargement
        chargement.remove();

        // Afficher la réponse de l'assistant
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


// ==========================================
// NOUVELLE PARTIE
// ==========================================

resetButton.addEventListener("click", function () {

    // Supprimer les messages affichés
    chat.replaceChildren();

    // Réafficher le message de bienvenue
    afficherMessage(
        "Bienvenue ! Je possède une recette que tu ne dois surtout pas découvrir. Prêt à relever le défi ?",
        "assistant"
    );

    input.value = "";

    input.focus();

});
