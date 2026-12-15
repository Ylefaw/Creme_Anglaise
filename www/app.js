
// ==========================================
// RÉCUPÉRATION DES ÉLÉMENTS HTML
// ==========================================

const form = document.getElementById("chat-form");
const input = document.getElementById("message");
const chat = document.getElementById("chat");
const resetButton = document.getElementById("reset-chat");
const sendButton = form.querySelector(".send-button");

const modeles = document.querySelectorAll(
    'input[name="model"]'
);

const API_URL = "http://127.0.0.1:8000/";

const MESSAGE_BIENVENUE =
    "Bienvenue ! Je possède une recette que tu ne dois surtout pas découvrir.\n\nPrêt à relever le défi ?";

let chargementEnCours = false;


// ==========================================
// DÉFILEMENT AUTOMATIQUE
// ==========================================

function defilerEnBas() {

    chat.scrollTop = chat.scrollHeight;

}


// ==========================================
// AFFICHAGE DES MESSAGES
// ==========================================

function afficherMessage(texte, type) {

    const message = document.createElement("div");

    message.classList.add("message", type);

    // Nom de l'auteur

    const auteur = document.createElement("span");

    auteur.classList.add("message-author");

    auteur.textContent = type === "user"
        ? "Vous"
        : "Assistant";

    // Bulle de conversation

    const bulle = document.createElement("div");

    bulle.classList.add("bubble");

    // textContent évite l'interprétation de code HTML

    bulle.textContent = texte;

    message.appendChild(auteur);
    message.appendChild(bulle);

    chat.appendChild(message);

    defilerEnBas();

    return message;

}


// ==========================================
// ANIMATION DE CHARGEMENT
// ==========================================

function afficherChargement() {

    const message = afficherMessage(
        "",
        "assistant"
    );

    message.classList.add("loading");

    const bulle = message.querySelector(".bubble");

    const texte = document.createElement("span");

    texte.textContent = "L'assistant réfléchit";

    const points = document.createElement("span");

    points.classList.add("loading-dots");
    points.setAttribute("aria-hidden", "true");

    for (let i = 0; i < 3; i++) {

        const point = document.createElement("span");

        points.appendChild(point);

    }

    bulle.appendChild(texte);
    bulle.appendChild(points);

    defilerEnBas();

    return message;

}


// ==========================================
// EXTRACTION DE LA RÉPONSE JSON
// ==========================================

function extraireReponse(data) {

    // Si la réponse est directement une chaîne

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

    // Formats de réponse pris en charge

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

        method: "GET",

        cache: "no-store",

        headers: {
            "Accept": "application/json"
        }

    });

    // Vérification du statut HTTP

    if (!response.ok) {

        throw new Error(
            "Erreur HTTP : " + response.status
        );

    }

    // Attendre la réponse complète du modèle

    const resultat = await response.json();

    // Récupération du texte de la réponse

    const reponse = extraireReponse(resultat);

    if (reponse === null) {

        console.warn(
            "Format JSON inconnu. Champs disponibles :",
            Object.keys(resultat ?? {})
        );

        throw new Error(
            "Impossible de récupérer la réponse du modèle."
        );

    }

    return reponse;

}


// ==========================================
// CONNEXION À GEMINI
// ==========================================

async function envoyerGemini(texte) {

    // À connecter avec l'API développée par Rayan

    return "Le modèle Gemini n'est pas encore connecté.";

}


// ==========================================
// GESTION DU CHARGEMENT
// ==========================================

function definirChargement(etat) {

    chargementEnCours = etat;

    sendButton.disabled = etat;
    resetButton.disabled = etat;
    input.disabled = etat;

    modeles.forEach(modele => {

        modele.disabled = etat;

    });

    sendButton.textContent = etat
        ? "Patientez..."
        : "Envoyer";

    chat.setAttribute("aria-busy", String(etat));

}


// ==========================================
// ENVOI DU FORMULAIRE
// ==========================================

form.addEventListener("submit", async function (event) {

    event.preventDefault();

    const texte = input.value.trim();

    // Empêcher les messages vides et doubles envois

    if (!texte || chargementEnCours) {

        return;

    }

    // Récupération du modèle sélectionné

    const modeleSelectionne = document.querySelector(
        'input[name="model"]:checked'
    );

    if (!modeleSelectionne) {

        afficherMessage(
            "Veuillez sélectionner un modèle.",
            "assistant"
        );

        return;

    }

    const modele = modeleSelectionne.value;

    // Afficher le message de l'utilisateur

    afficherMessage(texte, "user");

    // Vider le champ

    input.value = "";

    // Activer le chargement

    definirChargement(true);

    const chargement = afficherChargement();

    try {

        let reponse;

        // Choix du modèle

        if (modele === "local") {

            reponse = await envoyerModeleLocal(texte);

        } else if (modele === "gemini") {

            reponse = await envoyerGemini(texte);

        } else {

            throw new Error("Modèle inconnu.");

        }

        // Supprimer l'indicateur de chargement

        chargement.remove();

        // Afficher la réponse complète

        afficherMessage(reponse, "assistant");

    } catch (error) {

        chargement.remove();

        afficherMessage(
            "Une erreur est survenue. Veuillez réessayer.",
            "error"
        );

        console.error("Erreur API :", error);

    } finally {

        // Réactiver l'interface

        definirChargement(false);

        input.focus();

        defilerEnBas();

    }

});


// ==========================================
// NOUVELLE PARTIE
// ==========================================

resetButton.addEventListener("click", function () {

    if (chargementEnCours) {

        return;

    }

    // Supprimer les messages affichés

    chat.replaceChildren();

    // Réafficher le message de bienvenue

    afficherMessage(
        MESSAGE_BIENVENUE,
        "assistant"
    );

    input.value = "";

    input.focus();

});


// ==========================================
// INITIALISATION
// ==========================================

input.focus();
