# Traze

Traze is a local browser workspace for recording work evidence and preparing performance objectives.

## Open

Keep the files in this folder together and open index.html in a modern desktop browser.

On Mac, Launch.command starts a local server and opens Traze in your browser. You can also run the following command from the folder.

    python3 -m http.server 8765 --bind 127.0.0.1

Then open http://127.0.0.1:8765. Use the same browser and address each time to access the same workspace.

## Use

1. Open Settings to set your name and choose Junior or Senior view.
2. Log bugs with links and features with test case counts. Entries are editable in Evidence log.
3. Open Performance objectives to enter Actual answers, review the generated section 3.2 summary and choose a response for section 3.6.
4. Reviewer ratings, comments and final comments are left blank for managers to edit in Word.
5. Preview and download the Word document. All 15 objectives remain in the template. Blue Actual cells and reviewer fields remain blank in junior exports.

Section 3.2 includes individual links for one to four bugs and a count for five or more. All features are listed with their test case counts. Generated answers can be edited or restored using the generation button. All logged evidence contributes to the summary.

The Word export keeps sections 2 and 3 and Final Comments on new pages, keeps headings with the following content and expands comment boxes to the available page width. Word may paginate long answers differently depending on the installed fonts and printer settings.

## Local data and updates

Data is stored in the browser's local storage. The role selector controls the editing view for a personal workspace.

Before replacing an older copy, use Settings to export a JSON backup. Restore it in the updated copy if the workspace does not appear automatically. Restoring replaces the current workspace after confirmation. Older backups are supported and their current review answers are carried forward.


## Test cases and Excel evidence

Use Log Evidence to log a bug or a test case. Select an existing feature and project or create each from the dropdowns. Each test case has its own work date, number, title and result.

Bugs record severity and can optionally link to a test case. For an unlinked bug, select or create a project. A test case can also be created while logging a bug.

Performance Objectives calculates the test case count for each feature automatically and lists the feature name with its count. Older feature records with only a count remain visible for adding individual cases.

Open Traceability Matrix to select test cases, enter the workbook heading and optionally add screenshots and comments. Export Excel includes linked bug URLs and severity, colors result cells, and places screenshots within their rows. Empty screenshot and comment fields remain blank. Matrix details are stored with the test cases and included in JSON backups. They do not appear in the Word objectives document.

For multiple selected features, choose one worksheet with a table for each feature or a separate worksheet for each feature. The Excel File name controls the download name and each table heading uses the feature name. Evidence Log includes project, feature and result columns with corresponding filters.

Screenshots can be uploaded or pasted with Ctrl+V / Command+V after focusing Paste screenshot. New screenshots retain their original resolution in browser IndexedDB and JSON backups; Excel embeds the original image at a small display size. Select the image in Excel and drag a corner to enlarge it, or copy it into an image viewer. Older screenshots retain the quality of their originally saved copy.

Each screenshot can be up to 20 MB. Browser storage capacity varies by browser and device. JSON backups include the saved original screenshots. Updates at the same site address preserve browser data under normal conditions. Clearing site data or switching browsers can make the workspace unavailable, so keep a backup. Excel exports omit frozen panes to avoid a divider extending past the table.

## Years, sprints and bulk entry

The Evidence log can filter by calendar year and sprint. Sprint 1 of 2027 runs January 6–19, with subsequent sprints starting every 14 days. Sprints continue across year boundaries. A sprint belongs to the year in which it starts. The year filter uses the evidence work date, so combining it with a sprint shows the matching days in that calendar year.

Performance objectives has a Review year selector. Generated summaries and saved answers are scoped to that calendar year. Existing answers from older versions are assigned to the initially selected year and remain editable.

Use Bulk test case entry in the Evidence log to add multiple cases with a shared project, feature and work date. Duplicate case numbers within the feature and project are checked before saving.

Traze offers a monthly backup on the last day of the month or the next time it is opened after month end. Choosing No dismisses that month's reminder. Monthly backups use names such as `Jan Backup - Traze.json` and include that month's evidence, screenshots and any linked cases needed for its bugs. Restoring a monthly backup adds missing evidence. The Settings backup remains a full workspace backup.
