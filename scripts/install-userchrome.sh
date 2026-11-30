#!/usr/bin/env bash
#
# Installs, updates, or uninstalls the firefox-auto-vertical-tab userChrome.css and
# userContent.css rules into one or more Firefox profile directories (Linux/macOS).
# Linux counterpart of install-userchrome.ps1.
#
# Usage:
#   scripts/install-userchrome.sh                      # install into the default profile(s)
#   scripts/install-userchrome.sh -p <profile-dir>     # install into a specific profile
#   scripts/install-userchrome.sh -u                   # remove only the managed CSS blocks
#   scripts/install-userchrome.sh -u -p <profile-dir>
#
# Options:
#   -p, --profile-path <dir>   Target a specific Firefox profile directory. When omitted,
#                              profiles.ini is read from the standard, Snap, Flatpak and
#                              macOS Firefox locations to find the default profile(s).
#   -u, --uninstall            Remove the managed blocks without touching other rules.
#   -h, --help                 Show this help.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SNIPPET_DIR="$(dirname "$SCRIPT_DIR")/userChrome"
FILE_NAMES=("userChrome.css" "userContent.css")
BEGIN_RE='/\*[[:space:]]*BEGIN firefox-auto-vertical-tab[[:space:]]*\*/'

PROFILE_PATH=""
UNINSTALL=0

usage() {
  sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

die() {
  echo "Error: $*" >&2
  exit 1
}

while [ $# -gt 0 ]; do
  case "$1" in
    -p | --profile-path)
      [ $# -ge 2 ] || die "$1 requires a directory argument"
      PROFILE_PATH="$2"
      shift 2
      ;;
    -u | --uninstall)
      UNINSTALL=1
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      die "Unknown option '$1' (use -h for help)"
      ;;
  esac
done

trim() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

# Prints the default profile directories found in one Firefox root (the folder
# containing profiles.ini), one per line.
get_default_profiles_in_root() {
  local root="$1" ini="$1/profiles.ini"
  [ -f "$ini" ] || return 0

  local section="" in_profile=0 cur_path="" cur_rel=1 cur_def=0
  local install_defaults=() all_profiles=() default_profiles=()

  flush_profile() {
    if [ "$in_profile" -eq 1 ] && [ -n "$cur_path" ]; then
      local resolved
      if [ "$cur_rel" -eq 1 ]; then
        resolved="$root/$cur_path"
      else
        resolved="$cur_path"
      fi
      if [ -d "$resolved" ]; then
        all_profiles+=("$resolved")
        if [ "$cur_def" -eq 1 ]; then
          default_profiles+=("$resolved")
        fi
      fi
    fi
    in_profile=0
  }

  local line key value
  while IFS= read -r line || [ -n "$line" ]; do
    line="$(trim "${line%$'\r'}")"
    case "$line" in
      "" | \;* | \#*) continue ;;
      \[*\])
        flush_profile
        section="${line#\[}"
        section="${section%\]}"
        if [[ "$section" == Profile* ]]; then
          in_profile=1
          cur_path=""
          cur_rel=1
          cur_def=0
        fi
        continue
        ;;
    esac

    [[ "$line" == *=* ]] || continue
    key="$(trim "${line%%=*}")"
    value="$(trim "${line#*=}")"

    if [[ "$section" == Install* ]] && [ "$key" = "Default" ] && [ -n "$value" ]; then
      if [ -d "$root/$value" ]; then
        install_defaults+=("$root/$value")
      fi
    elif [ "$in_profile" -eq 1 ]; then
      case "$key" in
        Path) cur_path="$value" ;;
        IsRelative) [ "$value" = "1" ] && cur_rel=1 || cur_rel=0 ;;
        Default) [ "$value" = "1" ] && cur_def=1 || cur_def=0 ;;
      esac
    fi
  done <"$ini"
  flush_profile

  if [ "${#install_defaults[@]}" -gt 0 ]; then
    printf '%s\n' "${install_defaults[@]}"
  elif [ "${#default_profiles[@]}" -gt 0 ]; then
    printf '%s\n' "${default_profiles[@]}"
  elif [ "${#all_profiles[@]}" -eq 1 ]; then
    printf '%s\n' "${all_profiles[0]}"
  else
    echo "Could not uniquely determine the default Firefox profile from '$ini'. Pass -p explicitly." >&2
    return 1
  fi
}

get_default_profiles() {
  local roots=(
    "$HOME/.mozilla/firefox"
    "$HOME/snap/firefox/common/.mozilla/firefox"
    "$HOME/.var/app/org.mozilla.firefox/.mozilla/firefox"
    "$HOME/Library/Application Support/Firefox"
  )
  local found=0 root
  for root in "${roots[@]}"; do
    if [ -f "$root/profiles.ini" ]; then
      found=1
      get_default_profiles_in_root "$root"
    fi
  done
  [ "$found" -eq 1 ] || die "Could not find a Firefox profiles.ini. Pass -p explicitly."
}

pref_enabled() {
  local dir="$1" f
  for f in user.js prefs.js; do
    if [ -f "$dir/$f" ] &&
      grep -Eq "^[[:space:]]*user_pref\([[:space:]]*[\"']toolkit\.legacyUserProfileCustomizations\.stylesheets[\"'][[:space:]]*,[[:space:]]*true[[:space:]]*\)[[:space:]]*;" "$dir/$f"; then
      return 0
    fi
  done
  return 1
}

has_block() {
  grep -Eq "$BEGIN_RE" "$1"
}

is_blank() {
  ! grep -q '[^[:space:]]' "$1"
}

# Writes stdin-equivalent content (a string) to a file with exactly one trailing newline.
write_file() {
  printf '%s\n' "$2" >"$1"
}

uninstall_block() {
  local file="$1"
  if [ ! -f "$file" ]; then
    echo "No '$file' found; nothing to remove."
    return 0
  fi
  if ! has_block "$file"; then
    echo "Managed block not present in '$file'; nothing to remove."
    return 0
  fi

  local cleaned
  cleaned="$(awk '
    /\/\*[ \t]*BEGIN firefox-auto-vertical-tab[ \t]*\*\// { skip = 1 }
    !skip { print }
    /\/\*[ \t]*END firefox-auto-vertical-tab[ \t]*\*\// { skip = 0 }
  ' "$file")"

  if [ -z "$(trim "$cleaned")" ]; then
    rm -f "$file"
    echo "Removed managed block and deleted empty '$file'."
  else
    write_file "$file" "$cleaned"
    echo "Removed managed block from '$file' while preserving existing rules."
  fi
}

install_block() {
  local file="$1" snippet="$2"
  local content
  content="$(cat "$snippet")"

  if [ -f "$file" ]; then
    if has_block "$file"; then
      local updated
      updated="$(awk -v snip="$snippet" '
        /\/\*[ \t]*BEGIN firefox-auto-vertical-tab[ \t]*\*\// {
          if (!done) {
            while ((getline l < snip) > 0) print l
            close(snip)
            done = 1
          }
          skip = 1
        }
        !skip { print }
        /\/\*[ \t]*END firefox-auto-vertical-tab[ \t]*\*\// { skip = 0 }
      ' "$file")"
      write_file "$file" "$updated"
      echo "Updated firefox-auto-vertical-tab rules in '$file'."
    elif is_blank "$file"; then
      write_file "$file" "$content"
      echo "Installed firefox-auto-vertical-tab rules into '$file'."
    else
      local existing
      existing="$(cat "$file")"
      write_file "$file" "$existing"$'\n\n'"$content"
      echo "Appended firefox-auto-vertical-tab rules to '$file'."
    fi
  else
    write_file "$file" "$content"
    echo "Created '$file' with firefox-auto-vertical-tab rules."
  fi
}

# Resolve target profiles.
TARGETS=()
if [ -n "$PROFILE_PATH" ]; then
  [ -d "$PROFILE_PATH" ] || die "Profile directory does not exist: '$PROFILE_PATH'"
  TARGETS+=("$(cd "$PROFILE_PATH" && pwd)")
else
  while IFS= read -r p; do
    [ -n "$p" ] && TARGETS+=("$p")
  done < <(get_default_profiles)
  [ "${#TARGETS[@]}" -gt 0 ] || die "No Firefox profiles found. Pass -p explicitly."
fi

if [ "$UNINSTALL" -eq 0 ]; then
  for name in "${FILE_NAMES[@]}"; do
    [ -f "$SNIPPET_DIR/$name" ] || die "Could not find stylesheet snippet at '$SNIPPET_DIR/$name'"
  done
fi

for profile in "${TARGETS[@]}"; do
  chrome_dir="$profile/chrome"

  if [ "$UNINSTALL" -eq 1 ]; then
    for name in "${FILE_NAMES[@]}"; do
      uninstall_block "$chrome_dir/$name"
    done
    continue
  fi

  mkdir -p "$chrome_dir"
  for name in "${FILE_NAMES[@]}"; do
    install_block "$chrome_dir/$name" "$SNIPPET_DIR/$name"
  done

  if pref_enabled "$profile"; then
    echo "Verified: toolkit.legacyUserProfileCustomizations.stylesheets is enabled in '$profile'. Restart Firefox if it is currently running."
  else
    echo "WARNING: toolkit.legacyUserProfileCustomizations.stylesheets does not appear to be set to true in '$profile'." >&2
    echo "Next steps:"
    echo "  1. Open about:config in Firefox."
    echo "  2. Set toolkit.legacyUserProfileCustomizations.stylesheets to true."
    echo "  3. Restart Firefox completely."
  fi
done
