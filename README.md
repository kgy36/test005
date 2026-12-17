# 내 달력 (Supabase + Vercel)

- **Supabase**: 로그인(이메일/비밀번호)과 일정 저장(PostgreSQL + RLS)
- **Vercel**: `public/` 폴더를 정적 사이트로 배포 (서버 코드 없음)

## 1. Supabase 설정
1. https://supabase.com 에서 새 프로젝트를 만듭니다.
2. **SQL Editor**에 [`supabase/schema.sql`](supabase/schema.sql) 내용을 붙여넣고 **Run**을 누릅니다.
3. **Project Settings → API**에서 `Project URL`과 `anon public` 키를 복사해 [`public/config.js`](public/config.js)에 넣습니다.
   (service_role 키는 절대 넣지 마세요.)
4. **Authentication → URL Configuration**
   - `Site URL`: 배포 후 받은 Vercel 주소 (예: `https://my-calendar.vercel.app`)
   - `Redirect URLs`: `http://localhost:3000` 과 Vercel 주소를 추가
   - 이메일 인증 없이 바로 쓰려면 **Authentication → Providers → Email**에서 *Confirm email*을 끕니다.

## 2. 로컬 실행
```
npm run dev
```
(또는 `start.bat` 더블클릭)
→ http://localhost:3000

## 3. Vercel 배포
```
npx vercel login
npx vercel --prod
```
처음 실행하면 프로젝트 설정을 묻습니다. 모두 기본값(Enter)으로 두면 됩니다. `vercel.json`이 `public/` 폴더를 배포하도록 설정해 둡니다.
GitHub 저장소에 올린 뒤 Vercel 대시보드에서 Import해도 됩니다.
