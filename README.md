# Gyaan Gurukul AI

Roz kuch naya seekhne wala tool. Sirf HTML, CSS aur JavaScript (koi React nahi, koi database nahi). Data browser ke localStorage mein rehta hai. AI features Vercel serverless function (`api/gyaan.js`) ke through OpenAI-compatible API use karte hain.

## Files

- `index.html` - structure, header, tabs, panels
- `style.css` - heritage design (cream, deep brown, saffron, gold)
- `script.js` - logic, curated topics, summarizer, quiz, plan, Gyaan Ped, AI Duniya
- `api/gyaan.js` - Vercel serverless AI function
- `api/news.js` - AI news RSS fetcher (Vercel serverless)
- `.env.local` - local env reference (gitignored)
- `.gitignore`
- `README.md`

## Local run

Recommended (AI features ke liye):

```
npx vercel dev
```

Sirf UI preview (AI nahi chalega):

```
python -m http.server 3000
```

## AI setup (Vercel)

Vercel dashboard -> Project -> Settings -> Environment Variables:

- `GROQ_API_KEY` = aapki Groq API key
- `GROQ_MODEL` = model id (default `openai/gpt-oss-120b`)
- `AI_API_URL` = OpenAI-compatible base URL (default `https://api.groq.com/openai/v1`)

`.env.local` local reference ke liye hai; Vercel production mein env vars dashboard se aayenge. `.env.local` gitignored hai (secrets repo mein nahi).

## Features

1. Aaj ka Gyaan - 2 minute topics, history/science/culture/technology, no repeat of read topics
2. Kuch Bhi Pucho - topic + level (easy/normal/detail), AI explain
3. Summarizer - extractive main points, 20,000 char limit message
4. Quiz Me - 5 MCQ, 4 options, score + correct answers, 3+ = pass
5. Seekhne ka Plan - goal + days, day-wise plan (AI + fallback)
6. Gyaan Ped - SVG tree, one leaf per new passed quiz
7. AI Duniya - latest AI news (Google News RSS), AI concepts (simple Hindi), AI sawaal (chip suggestions), AI quiz (ai-basics topic)

## Customize

Topics `script.js` ke `TOPICS` array mein hain. Har topic ke saath 5 MCQ hain. Naya topic add karo: `{ id, title, category, minutes, body, takeaway, questions }`. Category: `history`, `science`, `culture`, `technology`.

## Deploy

Vercel par deploy karo (GitHub integration ya `npx vercel --prod`). Build command nahi chahiye; root directory yeh folder. `api/gyaan.js` automatically serverless function ban jata hai.

## Notes

- Streak, studied topics, passed quizzes aur leaves localStorage mein rehte hain.
- Koi database nahi hai.
- AI jawab configured provider tak ja sakte hain; sensitive data mat paste karo.
- Aakhir wali line adhoori thi; maine "har passed quiz = ek leaf" assume kiya. Agar kuch aur chahiye, bataiye.
