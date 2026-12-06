<?php
/* ═══════════════════════════════════════════════════════════
   Réception du formulaire de contact.
   Envoie le message par courriel, sans rien stocker sur le serveur.

   À VÉRIFIER À LA MISE EN LIGNE :
   — EXPEDITEUR doit être une adresse du domaine. Beaucoup d'hébergeurs
     refusent d'expédier un message dont le From est extérieur. Si les
     messages n'arrivent pas, créez la boîte ou l'alias correspondant.
   ═══════════════════════════════════════════════════════════ */

declare(strict_types=1);

const DESTINATAIRE = 'avocat@ilonapetithuguenin.fr';
const EXPEDITEUR   = 'no-reply@ilonapetithuguenin.fr';
const PAGE_RETOUR  = 'index.html';

/* ── Réponse : JSON pour la soumission en arrière-plan,
      redirection sinon (formulaire sans JavaScript) ── */
function repondre(bool $ok, string $message, int $code = 200): void
{
    $attendJson = (isset($_SERVER['HTTP_X_REQUESTED_WITH'])
            && strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) === 'fetch')
        || (isset($_SERVER['HTTP_ACCEPT'])
            && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false);

    if ($attendJson) {
        http_response_code($code);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
        return;
    }

    $etat = $ok ? 'ok' : 'erreur';
    header('Location: ' . PAGE_RETOUR . '?envoi=' . $etat . '#contact', true, 303);
}

/* mbstring n'est pas garanti sur tous les hébergements mutualisés */
function longueur(string $v): int
{
    return function_exists('mb_strlen') ? mb_strlen($v) : strlen($v);
}

/* ── Neutralise les retours à la ligne : sans quoi un champ peut
      injecter des en-têtes SMTP supplémentaires (Bcc, Reply-To…) ── */
function ligneSure(string $v): string
{
    return trim(str_replace(["\r", "\n", "%0a", "%0d"], ' ', $v));
}

/* ── Encodage RFC 2047 pour les accents dans l'objet ── */
function objetEncode(string $v): string
{
    return '=?UTF-8?B?' . base64_encode($v) . '?=';
}

/* ══════════════ Traitement ══════════════ */

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    repondre(false, 'Méthode non autorisée.', 405);
    exit;
}

/* Piège à robots : champ invisible que seuls les automates remplissent.
   On répond « ok » sans rien envoyer, pour ne pas les renseigner. */
if (!empty($_POST['site_web'] ?? '')) {
    repondre(true, 'Merci, votre message a bien été transmis.');
    exit;
}

$nom       = ligneSure((string)($_POST['nom'] ?? ''));
$courriel  = ligneSure((string)($_POST['email'] ?? ''));
$telephone = ligneSure((string)($_POST['telephone'] ?? ''));
$objet     = ligneSure((string)($_POST['objet'] ?? ''));
$message   = trim((string)($_POST['message'] ?? ''));
$rgpd      = !empty($_POST['rgpd'] ?? '');

$erreurs = [];
if (longueur($nom) < 2)                                   $erreurs[] = 'le nom';
if (!filter_var($courriel, FILTER_VALIDATE_EMAIL))         $erreurs[] = 'le courriel';
if ($objet === '')                                         $erreurs[] = 'l’objet de la demande';
if (longueur($message) < 10)                              $erreurs[] = 'le message';
if (!$rgpd)                                                $erreurs[] = 'votre accord pour être recontacté';

if ($erreurs) {
    repondre(false, 'Merci de renseigner ' . implode(', ', $erreurs) . '.', 422);
    exit;
}

/* ── Composition ── */
$corps = "Nouveau message depuis le site\n"
       . str_repeat('─', 46) . "\n\n"
       . "Nom       : {$nom}\n"
       . "Courriel  : {$courriel}\n"
       . "Téléphone : " . ($telephone !== '' ? $telephone : '—') . "\n"
       . "Objet     : {$objet}\n\n"
       . str_repeat('─', 46) . "\n\n"
       . $message . "\n\n"
       . str_repeat('─', 46) . "\n"
       . 'Reçu le ' . date('d/m/Y à H:i') . "\n"
       . 'Répondre à ce message écrit directement à l’expéditeur.' . "\n";

$entetes = implode("\r\n", [
    'From: Site Ilona Petithuguenin <' . EXPEDITEUR . '>',
    'Reply-To: ' . objetEncode($nom) . ' <' . $courriel . '>',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'X-Mailer: PHP/' . phpversion(),
]);

$envoye = @mail(
    DESTINATAIRE,
    objetEncode('[Site] ' . $objet . ' — ' . $nom),
    $corps,
    $entetes,
    '-f' . EXPEDITEUR
);

if ($envoye) {
    repondre(true, 'Merci, votre message est parti. Je vous réponds sous 48 heures ouvrées.');
} else {
    repondre(false,
        'L’envoi a échoué. Vous pouvez me joindre directement à ' . DESTINATAIRE
        . ' ou au 06 12 79 68 88.', 500);
}
