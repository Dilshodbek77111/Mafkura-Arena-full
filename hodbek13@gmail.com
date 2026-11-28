warning: in the working copy of '.env.example', LF will be replaced by CRLF the next time Git touches it
[1mdiff --git a/.env.example b/.env.example[m
[1mindex 4f0917d..ce3c28c 100644[m
[1m--- a/.env.example[m
[1m+++ b/.env.example[m
[36m@@ -17,10 +17,10 @@[m [mCORS_ORIGIN=http://localhost:3000[m
 TRUST_PROXY=false[m
 [m
 # Birinchi Bosh administrator (npm run admin:create uchun; ADMIN_PASSWORD ni faqat buyruq paytida bering, faylga yozmang)[m
[31m-ADMIN_EMAIL=payzullayevdilshodbek13@gmail.com [m
[32m+[m[32mADMIN_EMAIL=admin@example.com[m
 [m
 # Bloklangan foydalanuvchiga ko'rsatiladigan admin Telegram havolalari (vergul bilan)[m
[31m-ADMIN_TELEGRAM_LINKS=@dilshodbe7711,[m
[32m+[m[32mADMIN_TELEGRAM_LINKS=[m
 [m
 # Shartlar versiyalari (qabul qilingan versiya bazada saqlanadi)[m
 TOS_VERSION=tos-1[m
