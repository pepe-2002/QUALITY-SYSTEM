#!/usr/bin/env python3
"""Fabrique le flyer du soir à partir de la VRAIE prévision de mer.

    python3 bulletin.py            # demain matin
    python3 bulletin.py --jour 2   # après-demain

Ce que fait le script :
  1. interroge Open-Meteo (API marine + API météo) sur le couloir
     Ouroveni ↔ Hoani (point milieu -12.08 / 43.54, fuseau Indian/Comoro) ;
  2. calcule la houle et le vent moyens de la tranche 6h-10h, l'état de la mer
     sur l'échelle de Douglas, et la courbe de houle 5h-13h ;
  3. remplit `flyer8-soir-fb.template.html` et écrit `flyer8-soir-fb.html` ;
  4. écrit aussi `bulletin.json` (utile pour le texte de la publication).

Ensuite :  node render.js flyer8-soir-fb.html flyer-soir-facebook.png 1080 1350 2

⚠️ Ce flyer est DATÉ : il annonce la mer d'un matin précis. Le régénérer le
jour même, ne jamais republier celui de la veille.
⚠️ Toujours garder la mention de source et le rappel que le bulletin officiel
fait foi : on publie une prévision, pas une garantie.
"""
import argparse
import json
import os
import pathlib
import subprocess
import sys
import time
from datetime import date, datetime, timedelta, timezone

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import service                                 # noqa: E402  (état du service)

LAT, LON = -12.08, 43.54          # milieu du couloir Ouroveni – Hoani
TZ = 'Indian%2FComoro'
# Le proxy de session impose son propre certificat ; sur GitHub ce fichier
# n'existe pas et curl refuse de démarrer (erreur 77). D'où le test d'existence.
CACERT = '/root/.ccr/ca-bundle.crt'

MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
        'août', 'septembre', 'octobre', 'novembre', 'décembre']
JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

# échelle de Douglas, simplifiée aux cinq degrés utiles à une traversée
# 🚩 RÉÉCRITS LE 02/09/2026 — LE PATRON : « TOUS LES MOTS DOIVENT ÊTRE PREMIUM ».
# Deux défauts, et le second est le vrai :
# · l'atténuation (« un peu de mouvement », « ça bouge ») — une marque qui
#   relativise sa propre information invite à ne pas la croire ;
# · ⛔ LE VOUVOIEMENT. « prévoyez », « vérifiez », « attendez » : ces trois
#   phrases étaient les SEULES de toute la marque à vouvoyer. Partout ailleurs
#   on dit « tu » — dans les titres, les corps, les appels à l'action. Le
#   bulletin change donc de personne au milieu de la page, et personne ne
#   l'avait vu parce que ces phrases ne sortent qu'un jour de mer forte.
# 📌 UNE MARQUE QUI CHANGE DE PERSONNE CHANGE D'IDENTITÉ. Et un défaut qui ne
# se montre que dans un cas rare est un défaut qu'on ne trouve jamais en
# regardant le cas ordinaire — il faut aller le chercher dans la table.
DOUGLAS = [
    (0.50, 'MER BELLE',      'Rien ne devrait te gêner.'),
    (1.25, 'MER PEU AGITÉE', 'La mer remue. La traversée reste normale.'),
    (2.50, 'MER AGITÉE',     'Ça remue. Suis les consignes du commandant.'),
    (4.00, 'MER FORTE',      'Conditions dures. Vérifie que ton départ est maintenu.'),
    (99.0, 'MER TRÈS FORTE', 'Attends le bulletin officiel avant de descendre.'),
]
LABELS = ['BELLE', 'PEU AGITÉE', 'AGITÉE', 'FORTE', 'TRÈS FORTE']
ROSE = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest']


# ⏳ PATIENCE DEVANT UN QUOTA — ajouté le 12/12/2026, voir `api()`.
# Un refus de quota n'est pas une panne : c'est un « pas maintenant ». Mesuré le
# 29/11, il s'est libéré en ~65 min. D'où une patience d'environ 80 minutes…
PATIENCE_QUOTA = 80 * 60          # …au total, tous appels confondus
PAUSE_QUOTA = 8 * 60              # …par palier, soit une dizaine de tentatives
# …mais JAMAIS au-delà de 19h30 UTC = 22h30 aux Comores. Un bulletin de la nuit
# est nuisible (leçon du 28/08 : celui de 3h38 avait occupé la place du jour).
LIMITE_UTC = 19 * 3600 + 30 * 60
_DEPART = time.monotonic()


def _refus_de_quota(raison):
    """Le fournisseur dit-il « pas maintenant » (quota) ou « non » (erreur) ?"""
    r = (raison or '').lower()
    return any(m in r for m in ('limit', 'quota', 'too many', 'try again'))


def _encore_le_temps():
    """Reste-t-il du budget de patience, et sommes-nous avant 22h30 locales ?"""
    if time.monotonic() - _DEPART >= PATIENCE_QUOTA:
        return False, 'budget de patience épuisé (%d min)' % (PATIENCE_QUOTA // 60)
    h = datetime.now(timezone.utc)
    if h.hour * 3600 + h.minute * 60 + h.second >= LIMITE_UTC:
        return False, 'il est trop tard aux Comores pour un bulletin du soir'
    return True, ''


def api(url, essais=4):
    """Open-Meteo passe par le proxy de session : prévoir les coupures TLS."""
    dernier = ''
    # ⚠️ `n` ne compte QUE les échecs de transport (coupure TLS, réponse vide,
    # JSON illisible). Une attente de quota n'est pas un essai perdu : sinon la
    # patience de 80 min serait rognée à quatre tentatives, et le compteur
    # prévu pour les coupures réseau servirait à deux choses à la fois.
    n = 0
    while n < essais:
        cmd = ['curl', '-sS', '--max-time', '25']
        if os.path.isfile(CACERT):
            cmd += ['--cacert', CACERT]
        out = subprocess.run(cmd + [url], capture_output=True, text=True)
        if out.returncode == 0 and out.stdout.strip():
            try:
                rep = json.loads(out.stdout)
            except json.JSONDecodeError as e:
                dernier = str(e)
            else:
                # 🔴 22/11/2026 — OPEN-METEO RÉPOND PARFOIS « NON » EN JSON, ET
                # ON NE LE LISAIT PAS. Le 14/11 il renvoyait
                #   {"error":true,"reason":"Daily API request limit exceeded..."}
                # (quota journalier de l'IP partagée du proxy). Ce JSON se
                # chargeait sans erreur, `api()` le rendait tel quel, et le
                # programme mourait trente lignes plus loin sur
                # `KeyError: 'hourly'`. J'ai découvert la vraie cause en
                # interrogeant l'API À LA MAIN — le programme, lui, ne l'a
                # jamais dite.
                # 📌 **UN PROGRAMME QUI NE LIT PAS LE REFUS QU'ON LUI RÉPOND
                # FAIT PASSER UNE RÉPONSE CLAIRE POUR UNE PANNE OBSCURE.**
                #
                # ⏳ 12/12/2026 — ET ON DISTINGUE MAINTENANT DEUX REFUS.
                # Le 22/11 j'écrivais ici : « on ne réessaie PAS un refus de
                # quota, quatre essais de plus ne font que confirmer le non en
                # 112 s ». C'était juste sur 112 s, et faux sur la journée :
                # · 29/11 — refus à 19h29, puis **le même chemin passe à 20h55**
                #   (65 min plus tard) : le bulletin est sorti par un cron.
                # · 11/12 — refus à 19h26, et cette fois **aucun cron de secours
                #   n'est tombé dans la fenêtre** (le suivant à 4h28 du matin,
                #   donc bridé, à juste titre). **Soir manqué.**
                # ➡️ Les deux soirs, le fournisseur se serait probablement
                # libéré ; ce qui a manqué le 11/12, c'est quelqu'un pour
                # redemander. On ne peut pas compter sur l'horloge de GitHub,
                # qui livre ses `cron` quand elle veut : **la patience doit être
                # dans le programme, pas dans le filet.**
                # 📌 **UN QUOTA N'EST PAS UNE PANNE, C'EST UN « PAS
                # MAINTENANT » : ON NE RÉESSAIE PAS PLUS VITE, ON RÉESSAIE PLUS
                # LONGTEMPS.**
                # ⚖️ Ce qui ne change PAS : un refus qui n'est pas un quota
                # (paramètre invalide, zone inconnue…) sort toujours tout de
                # suite — réessayer ne le fera pas changer d'avis.
                if isinstance(rep, dict) and rep.get('error'):
                    raison = rep.get('reason', 'sans raison donnée')
                    if not _refus_de_quota(raison):
                        sys.exit('Open-Meteo REFUSE la demande : %s' % raison)
                    ok, pourquoi = _encore_le_temps()
                    if not ok:
                        sys.exit('Open-Meteo refuse pour quota depuis trop '
                                 'longtemps (%s) : %s' % (pourquoi, raison))
                    print('Open-Meteo refuse pour quota (« %s ») — nouvelle '
                          'tentative dans %d min.' % (raison, PAUSE_QUOTA // 60),
                          flush=True)
                    time.sleep(PAUSE_QUOTA)
                    continue        # sans toucher à `n` : voir plus haut
                return rep
        else:
            dernier = out.stderr.strip() or 'réponse vide'
        time.sleep(2 * (n + 1))
        n += 1
    sys.exit('Open-Meteo injoignable après %d essais : %s' % (essais, dernier))


def cardinal(deg):
    return ROSE[int((deg % 360) / 45 + .5) % 8]


def de_direction(d):
    """« de nord-est », mais « d'est » et « d'ouest ».

    Écrit le 30/12/2026, après avoir publié « vent 9 km/h de est » sur la page
    ET « VENT DE EST » sur l'image. Deux des huit points de la rose commencent
    par une voyelle (`est`, `ouest`) : une fois sur quatre, en moyenne, le
    bulletin partait en mauvais français. 📌 La préposition se calcule là où le
    mot est choisi, jamais dans le gabarit : un gabarit ne sait pas quelle
    direction il recevra.
    """
    return ("d'" if d[0] in 'aeiouéèAEIOU' else 'de ') + d


def fr_date(d):
    # « 1er janvier », pas « 1 janvier » : voir service.quantieme()
    return f'{JOURS[d.weekday()]} {service.quantieme(d.day)} {MOIS[d.month - 1]}'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--jour', type=int, default=1, help='1 = demain (défaut)')
    args = ap.parse_args()

    cible = date.today() + timedelta(days=args.jour)
    jours = args.jour + 1

    mer = api(f'https://marine-api.open-meteo.com/v1/marine?latitude={LAT}&longitude={LON}'
              f'&hourly=wave_height,wave_period&timezone={TZ}&forecast_days={jours}')
    vent = api(f'https://api.open-meteo.com/v1/forecast?latitude={LAT}&longitude={LON}'
               f'&hourly=wind_speed_10m,wind_direction_10m&timezone={TZ}&forecast_days={jours}')

    t = mer['hourly']['time']
    idx = {h: i for i, h in enumerate(t)}
    jour = cible.isoformat()

    def serie(source, cle, h0, h1):
        return [source['hourly'][cle][idx[f'{jour}T{h:02d}:00']]
                for h in range(h0, h1 + 1) if f'{jour}T{h:02d}:00' in idx]

    houle_matin = serie(mer, 'wave_height', 6, 10)
    periode_matin = serie(mer, 'wave_period', 6, 10)
    vent_matin = serie(vent, 'wind_speed_10m', 6, 10)
    dir_matin = serie(vent, 'wind_direction_10m', 6, 10)
    courbe = serie(mer, 'wave_height', 5, 13)
    if not houle_matin or not courbe:
        sys.exit('Pas de données pour ' + jour)

    houle = sum(houle_matin) / len(houle_matin)
    periode = sum(periode_matin) / len(periode_matin)
    v = sum(vent_matin) / len(vent_matin)
    dirv = cardinal(sum(dir_matin) / len(dir_matin))
    etat, conseil = next((n, c) for seuil, n, c in DOUGLAS if houle < seuil)
    # tous les conseils de Douglas supposent qu'une vedette part : pendant une
    # fermeture, celui-ci est remplacé (service.py, une seule source de vérité)
    conseil = service.conseil_bulletin(conseil)
    niveau = next(i for i, (seuil, _, _) in enumerate(DOUGLAS) if houle < seuil)

    # --- courbe de houle : chemins SVG dans une boîte 908 x 104
    Wc, Hc, pad = 908, 116, 16
    lo, hi = min(courbe), max(courbe)
    if hi - lo < 0.25:                      # évite une courbe écrasée ou plate
        mid = (hi + lo) / 2
        lo, hi = mid - 0.15, mid + 0.15
    pts = []
    for i, val in enumerate(courbe):
        x = round(i * Wc / (len(courbe) - 1), 1)
        y = round(Hc - pad - (val - lo) / (hi - lo) * (Hc - 2 * pad), 1)
        pts.append((x, y))
    courbe_d = 'M' + ' L'.join(f'{x} {y}' for x, y in pts)
    aire_d = f'{courbe_d} L{pts[-1][0]} {Hc} L{pts[0][0]} {Hc} Z'
    points = ''.join(
        f'<circle cx="{x}" cy="{y}" r="3.8" fill="#0B2149" stroke="#FBC93C" stroke-width="2.4"/>'
        for x, y in pts)
    # l'heure de départ la plus courante est repérée avec sa valeur
    ix = 2                                     # 5h + 2 = 7h
    px, py = pts[ix]
    val = f'{courbe[ix]:.1f}'.replace('.', ',')     # la virgule UNIQUEMENT ici :
    ty = py - 32 if py > 46 else py + 12            # jamais sur les coordonnées
    points += (
        f'<circle cx="{px}" cy="{py}" r="7" fill="#FBC93C" stroke="#0B2149" stroke-width="3"/>'
        f'<rect x="{px - 36}" y="{ty}" width="72" height="23" rx="7" fill="#FBC93C"/>'
        f'<text x="{px}" y="{ty + 16.5}" text-anchor="middle" '
        f'font-family="Archivo,Inter,sans-serif" font-size="13.5" font-weight="900" '
        f'fill="#0B2149">7h · {val} m</text>')
    heures = ''.join(f'<span>{h}h</span>' for h in range(5, 14))

    gauge = ''.join(f'<div class="{"on" if i <= niveau else ""}"></div>' for i in range(5))
    gauge_lab = ''.join(f'<span class="{"on" if i == niveau else ""}">{l}</span>'
                        for i, l in enumerate(LABELS))

    # amplitude de la matinée. Quand la houle est régulière (ce qui arrive
    # souvent en saison sèche), l'arrondi au décimètre donnait « 0,9–0,9 m » :
    # ça ressemble à un bug alors que c'est une bonne nouvelle. On la nomme.
    hmin, hmax = f'{min(courbe):.1f}', f'{max(courbe):.1f}'
    virg = lambda s: s.replace('.', ',')
    if hmin == hmax:
        ampli = f'{virg(hmin)}<i>m</i>'
        ampli_lab = 'HOULE RÉGULIÈRE 5H-13H'
        plage = f'régulière, autour de {virg(hmin)} m'
    else:
        ampli = f'{virg(hmin)}–{virg(hmax)}<i>m</i>'
        ampli_lab = 'MATINÉE 5H-13H'
        plage = f'de {virg(hmin)} m à {virg(hmax)} m'

    # heure des Comores (UTC+3), pas celle du serveur
    maj = datetime.now(timezone(timedelta(hours=3))).strftime('le %d/%m à %Hh%M')
    vals = {
        'OVER': f'BULLETIN MER · {fr_date(cible).upper()} · 6H-10H',
        'TITRE_BULLETIN': f'{fr_date(cible).upper()} MATIN',
        'ETAT': etat,
        # 02/09/2026 — ETAT vaut « MER AGITÉE » ; l'accroche dit maintenant
        # « TA MER EST … », donc il lui faut l'état SANS le mot « mer », sinon
        # on lirait « TA MER EST MER AGITÉE ». On ne touche pas à ETAT : il est
        # utilisé par le JSON et par le texte du post, et changer son sens pour
        # arranger une mise en page casserait les deux.
        'ETAT_COURT': LABELS[niveau],
        'CONSEIL': conseil,
        'HOULE': f'{houle:.1f}'.replace('.', ','),
        'VENT': f'{v:.0f}',
        'DIRV': dirv.upper(),
        # la préposition est collée ici, pas dans le gabarit : voir
        # `de_direction()`. « VENT D'EST », jamais « VENT DE EST ».
        'DE_DIRV': de_direction(dirv).upper(),
        'PERIODE': f'{periode:.1f}'.replace('.', ','),
        'AMPLI': ampli, 'AMPLI_LAB': ampli_lab, 'PLAGE': plage,
        'COURBE': courbe_d, 'AIRE': aire_d, 'POINTS': points, 'HEURES': heures,
        'GAUGE': gauge, 'GAUGE_LAB': gauge_lab, 'MAJ': maj,
    }

    # --- le bandeau d'or dépend de l'état du service, pas de la mer ---------
    # Fermé, « RÉSERVE POUR DEMAIN » serait un mensonge imprimé sur un bulletin
    # par ailleurs exact. Le bulletin continue de partir (informer n'est pas
    # vendre, et c'est les jours sans traversée qu'il se remarque), mais il
    # n'appelle plus à réserver.
    cta_titre, cta_adr, cta_wa = service.cta_bulletin()
    vals.update({'CTA_TITRE': cta_titre, 'CTA_ADR': cta_adr, 'CTA_WA': cta_wa})

    html = open('flyer8-soir-fb.template.html').read()
    for k, val in vals.items():
        html = html.replace('{{' + k + '}}', str(val))
    open('flyer8-soir-fb.html', 'w').write(html)

    json.dump({'date': jour, 'etat': etat, 'houle_m': round(houle, 2),
               'periode_s': round(periode, 1), 'vent_kmh': round(v),
               'vent_direction': dirv, 'courbe_5h_13h': courbe,
               'releve': maj, 'source': 'Open-Meteo Marine + Forecast'},
              open('bulletin.json', 'w'), ensure_ascii=False, indent=2)

    # --- l'appel de fin, lui aussi suspendu quand le service l'est ----------
    if service.ouvert():
        appel = """Ta place pour demain se prend maintenant :
• Tu choisis ton départ sur moheligo.com
• Tu paies par MVola ou kartaPay
• Ton billet QR arrive tout de suite

moheligo.com — et demain matin, tu embarques tranquille."""
    else:
        # 🚩 30/08/2026 — CE BLOC NE DIT PLUS « JUSQU’À NOUVEL ORDRE » EN DUR.
        # Le patron a donné une date de reprise (prévue mardi). « Jusqu’à nouvel
        # ordre » resterait vrai au sens strict et FAUX au sens utile : on aurait
        # une nouvelle et on continuerait à dire qu’on n’en a pas. Le bulletin du
        # soir est le rendez-vous quotidien — c’est là que la nouvelle doit
        # tomber, pas dans un post commercial.
        # 📌 La phrase vient de `service.paragraphe_reprise()`, pas d’ici : une
        # date de reprise ne doit exister qu’à UN endroit dans tout le dépôt,
        # sinon on en corrige une et on en oublie trois (leçon du 26/08).
        appel = """⛔ RAPPEL : LES TRAVERSÉES SONT ENCORE SUSPENDUES CE SOIR.
On ne prend pas de réservation pour demain matin — et on continue à publier la
mer chaque soir, pour que tu voies le calme revenir en même temps que nous.

""" + service.paragraphe_reprise() + """

Si tu as un billet : changer la date est gratuit. """ + service.phrase_remboursement() + """

moheligo.com — WhatsApp +269 479 43 28"""

    # texte de publication prêt à copier, avec les chiffres du jour
    # le premier commentaire vit dans service.py, comme le bandeau : tout ce
    # qui promet une traversée doit suivre l’état du service
    commentaire = service.commentaire_bulletin()

    texte = f"""LA MER DE DEMAIN, CE SOIR.

Demain matin entre Ouroveni et Hoani : {etat.lower()}.
Houle {vals['HOULE']} m, vent {vals['VENT']} km/h {de_direction(dirv)}, période {vals['PERIODE']} secondes.
{conseil}

C’est ça, MoheliGo : tu sais avant de quitter la maison.
La météo mer des 7 prochains jours est dans l’application, mise à jour en continu.

{appel}

Prévision Open-Meteo relevée {maj}. Le bulletin officiel affiché dans
l’application fait foi avant l’embarquement.

#MoheliGo #Mohéli #Comores #MétéoMer #Traversée #Ouroveni #Hoani

--- premier commentaire ---
{commentaire}
"""
    open('texte-du-jour.txt', 'w').write(texte)

    print(f'{fr_date(cible)} matin : {etat.lower()}, houle {houle:.2f} m, '
          f'vent {v:.0f} km/h {dirv}, période {periode:.1f} s')
    print('-> flyer8-soir-fb.html + bulletin.json + texte-du-jour.txt')


if __name__ == '__main__':
    main()
