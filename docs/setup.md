# Einrichtung (Supabase, Google, Vercel)

## 1. Supabase-Projekt anlegen
1. Auf https://supabase.com anmelden und "New project" wählen (Free Plan, Region EU, z. B. Frankfurt).
2. Datenbank-Passwort setzen und sicher aufbewahren.
3. Unter Project Settings > API die **Project URL** und den **Publishable key** (`sb_publishable_...`) notieren.
   Den `secret`/`service_role` Key nirgends eintragen, wir brauchen ihn aktuell nicht.

## 2. Google OAuth einrichten
1. https://console.cloud.google.com öffnen, ein Projekt anlegen.
2. APIs & Services > OAuth consent screen: User Type "External", App-Name "Originals", Support-E-Mail setzen.
   Unter "Audience" die Testnutzer (die Gmail-Adressen deiner Freunde) eintragen, solange die App im Status "Testing" ist.
3. APIs & Services > Credentials > Create credentials > OAuth client ID > Typ "Web application".
4. Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   (die genaue URL steht in Supabase unter Authentication > Sign In / Providers > Google).
5. Client ID und Client Secret kopieren.
6. In Supabase: Authentication > Sign In / Providers > Google aktivieren und Client ID und Secret einfügen.

## 3. Supabase-URLs
Authentication > URL Configuration:
- Site URL: die spätere Vercel-URL (z. B. `https://originapp.vercel.app`)
- Redirect URLs: `https://originapp.vercel.app/auth/callback` und `http://localhost:3000/auth/callback`

## 4. Datenbank-Migrationen einspielen
```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

## 5. Vercel
1. https://vercel.com mit GitHub anmelden, das Repository importieren (Hobby Plan).
2. Environment Variables setzen:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Deployen. Danach die Vercel-URL in Schritt 3 eintragen.

Hinweis: Das Supabase-Free-Projekt wird nach 7 Tagen ohne Aktivität pausiert. Regelmäßige Nutzung verhindert das.
