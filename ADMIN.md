# Adding school events (admin page)

Events on the website are managed at **https://eapasindu-sudo.github.io/tcc-website/admin.html**
(there is also a small "Admin" link at the bottom of the website).

## One-time setup: create an access token
The admin page saves events straight into the website files on GitHub, so it needs a
GitHub access token from the account that owns the `tcc-website` repository.

1. Sign in to GitHub and open https://github.com/settings/personal-access-tokens/new
2. **Token name**: `TCC events admin`
3. **Expiration**: choose the longest option you are comfortable with (e.g. 1 year).
4. **Repository access**: *Only select repositories* → `tcc-website`.
5. **Permissions → Repository permissions → Contents**: **Read and write**.
6. Click **Generate token** and copy it (it starts with `github_pat_`).

Paste this token on the admin page and click **Sign in**. It is remembered only in
that browser. Anyone with the token can change the website, so keep it private.

## Using the admin page
- Fill in the form and click **Save event**. The website updates in about a minute.
- **Edit** loads an event back into the form; **Delete** asks you to click twice.
- Events whose date has passed move to "Past events" on the website automatically.

## Username and password sign-in

After the first-time setup, the admin page asks only for a username and password.

1. Open `admin.html`. If no admin account exists yet, it shows **First-time setup**.
2. Enter the username, a password, and the GitHub token (created as described above), then press **Save**.
3. The token is locked with the password and saved to `data/admin-key.json`. Nobody can read the token from that file without the password.
4. From then on, sign in with the username and password only. Use **Change password** after signing in to change either one.

If the token expires or is revoked, delete `data/admin-key.json` in GitHub and run the first-time setup again with a new token.
Use a long password: the locked file is public, so a short password could be guessed with enough computing power.

## Exam results (admin only)

On the admin page, **Exam results** saves marks for Grades 6–11 term tests, O/L and A/L.
Upload an Excel (.xlsx, .xls, .csv) or Word (.docx, marks in a table) file, check the detected columns in the preview, then **Save results**.
Results are encrypted with a key that is kept inside the password-locked sign-in file, so they can only be opened on the admin page after signing in. Use **View** to search and **Download Excel (CSV)** to export.
If the GitHub token changes, sign in and use **Change password** to enter the new token. Do not delete `data/admin-key.json`: that would make saved results impossible to open.

## A/L Results Analyzer

Open **al-results.html** (links: the Admin page's Exam results card, the Teachers page, and the website footer).
Upload the A/L results Excel sheet to see the dashboard, subject, stream, student, top-performer and General English/CGT analysis, with CSV and PDF reports.
The sheet is read in the browser. To keep it on the website, open **Saved Results** in the analyzer, sign in with the admin username and password, and press **Save**.
Saved analyses are encrypted with the same key as the exam results, in `data/al-results/`. Admin and teacher accounts can sign in there and press **Open** to load one; only the admin can save or delete.
**Insights** shows automatic key findings, students who missed university entrance by one subject (CSV and PDF), result patterns (3A, 2A 1B …), the Z-score spread and each subject against the school average.
**Year Comparison** compares two or more saved analyses (overall, by stream and by subject) after signing in on Saved Results.

## Term test marks (teachers enter marks)

Teachers sign in at **teacher.html**, pick a term test, class and subject, and type the marks. Any teacher can open **Class marks** to see a whole class: every subject, total, average, place, and a subject summary (average, highest, lowest, pass count, A/B/C/S/W). CSV download and print are there too.

### One-time setup: a private repository for marks
Marks are kept in a separate **private** repository, so the token teachers use can save marks but cannot change the website.

1. Open https://github.com/new, name it `tcc-marks`, choose **Private**, and press **Create repository**.
2. Open https://github.com/settings/personal-access-tokens/new
   - **Token name**: `TCC marks`
   - **Expiration**: the longest you are comfortable with (e.g. 1 year).
   - **Repository access**: *Only select repositories* → `tcc-marks` (**not** `tcc-website`).
   - **Permissions → Repository permissions → Contents**: **Read and write**.
   - Press **Generate token** and copy it.
3. On the admin page, in **Term tests & marks**, enter `eapasindu-sudo/tcc-marks` and the token, then press **Save marks storage**.

The token is encrypted with the results key and saved to `data/marks-key.json`, so only signed-in admin and teacher accounts can use it. If it expires, make a new one and use **Change marks storage**.

### Using it
- **Add term test**: choose year, term and grades. A new test is open for mark entry at once.
- **Close mark entry** stops teachers from saving changes; they can still view the marks. **Open mark entry** allows changes again.
- **Subjects** (one per line) can be changed for Grades 6–9, 10–11 and 12–13.
- Students and classes come from **Student details** on the admin page, so add students there first.
- Marks: a number from 0 to 100, `ab` for absent, or empty if the student does not take the subject. A column of marks can be pasted from Excel.
- Each class has one file per term test, and saving changes only that one subject, so two teachers can save different subjects of the same class at the same time.
- Closing mark entry is checked by the teacher page before every save. A teacher who has the token could still write to the marks repository by other means, so give teacher accounts only to staff.
