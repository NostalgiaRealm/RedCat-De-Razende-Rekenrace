<?php
// wp eval-file add-card.php [apply] : puts the game's card on Ready to Play (page 19). Without "apply" it only reports. Fills the first empty column of the games, or adds a row;
// an existing card is replaced in place. Everything else on the page stays byte for byte the same, and the old text is kept in an option first. (From the Dora port.)
defined('ABSPATH') || exit;
$need = static function ($ok, $why) { if (!$ok) { WP_CLI::error($why); } };
$dir = '/import/maintenance/add-redcatrekenrace'; $play = 'https://games.nostalgiarealm.com/redcatrekenrace/'; $empty = "<!-- wp:column -->\n<div class=\"wp-block-column\"></div>\n<!-- /wp:column -->";
$alt = trim(file_get_contents("$dir/alt.txt")); $png = "$dir/picture.png"; $slug = 'redcat-razende-rekenrace-' . substr(hash_file('sha256', $png), 0, 12); $apply = ($args[0] ?? '') === 'apply';
$page = get_post(19); $need($page && $page->post_name === 'ready-to-play' && $page->post_status === 'publish', 'page 19 is not Ready to Play'); $old = $page->post_content;
$media = get_posts(['post_type' => 'attachment', 'post_status' => 'inherit', 'numberposts' => 2, 'name' => $slug]); $id = $media ? $media[0]->ID : 0;
foreach (['file' => 'wp_tempnam', 'media' => 'media_handle_sideload', 'image' => 'wp_generate_attachment_metadata', 'post' => 'wp_check_post_lock'] as $f => $fn) if (!function_exists($fn)) require_once ABSPATH . "wp-admin/includes/$f.php";
$need(!wp_check_post_lock(19), 'somebody is editing the page');
if ($apply && !$id) { $tmp = wp_tempnam('rekenrace.png'); $need(copy($png, $tmp), 'copy'); $id = media_handle_sideload(['name' => "$slug.png", 'tmp_name' => $tmp], 0, 'RedCat: De Razende Rekenrace', ['post_name' => $slug]); $need(!is_wp_error($id), 'picture not imported'); update_post_meta($id, '_wp_attachment_image_alt', wp_slash($alt)); }
$url = $id ? wp_get_attachment_url($id) : 'https://www.nostalgiarealm.com/not-yet.png';
$card = strtr(rtrim(file_get_contents("$dir/card.html")), ['@ID@' => (string) ($id ?: 1), '@URL@' => esc_url($url), '@ALT@' => esc_attr($alt)]);
preg_match_all('~<!-- wp:columns(?: \{.*?\})? -->.*?<!-- /wp:columns -->~s', $old, $rows, PREG_OFFSET_CAPTURE); $spot = $free = null; $end = 0;
foreach ($rows[0] as [$row, $at]) { if (!str_contains($row, 'https://games.nostalgiarealm.com/')) continue; $end = $at + strlen($row);
  preg_match_all('~<!-- wp:column(?: \{.*?\})? -->.*?<!-- /wp:column -->~s', $row, $cols, PREG_OFFSET_CAPTURE); foreach ($cols[0] as [$c, $o]) { if (str_contains($c, $play)) { $need(!$spot, 'two cards'); $spot = [$at + $o, strlen($c)]; } elseif ($c === $empty && !$free) $free = [$at + $o, strlen($c)]; } }
$need($end, 'no games found on the page'); $how = $spot ? 'replace' : ($free ? 'fill' : 'append');
if ($spot || $free) { [$a, $n] = $spot ?: $free; $new = substr_replace($old, $card, $a, $n); } else $new = substr_replace($old, "\n\n<!-- wp:columns -->\n<div class=\"wp-block-columns\">" . $card . "\n" . str_repeat($empty . "\n", 2) . "</div>\n<!-- /wp:columns -->", $end, 0);
$links = static fn($h) => preg_match_all('~wp-element-button" href="https://games\.nostalgiarealm\.com/~', $h); $need(substr_count($new, $play) === 1 && $links($new) === $links($old) + ($spot ? 0 : 1), 'the page would not come out right');
if (!$apply) { WP_CLI::log("would $how; " . $links($old) . ' games now'); return; } if ($new === $old) { WP_CLI::log('already right'); return; }
$keep = 'nr_ready_to_play_backup_' . gmdate('Ymd_His') . '_rekenrace'; $need(add_option($keep, $old, '', false) && get_option($keep) === $old, 'no backup, nothing changed');
$raw = static function ($d, $p) use ($new) { if ((int) ($p['ID'] ?? 0) === 19 && $d['post_type'] === 'page') $d['post_content'] = wp_slash($new); return $d; }; add_filter('wp_insert_post_data', $raw, PHP_INT_MAX, 2); $r = wp_update_post(wp_slash(['ID' => 19, 'post_content' => $new]), true); remove_filter('wp_insert_post_data', $raw, PHP_INT_MAX);
clean_post_cache(19); $need($r === 19 && get_post_field('post_content', 19, 'raw') === $new, "saved text differs, backup in $keep"); WP_CLI::success("$how; picture $url; backup $keep");
