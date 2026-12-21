<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class Col3QuestionBankSeeder extends Seeder
{
    public function run(): void
    {
        $courseId = 26; // Computer Operaton Level - 3

        DB::table('course_questions')->where('course_id', $courseId)->delete();

        $mcqs = [
            // 1-30 from attached ICT / Computer Applications Practice Set PDF
            ['What is the main purpose of using Portrait and Landscape page orientations?', 'Change page color', 'Change page orientation', 'Insert a chart', 'Protect a file', 'B'],
            ['Which MS Word feature is used to refer to another part of the same document?', 'Cross-reference', 'WordArt', 'Mail Merge', 'Track Changes', 'A'],
            ['Which of the following is a common PowerPoint presentation file format?', '.pptx', '.xlsx', '.docx', '.txt', 'A'],
            ['Which PowerPoint animation category is best for making text appear on the slide?', 'Entrance', 'Exit', 'Motion Paths', 'Emphasis', 'A'],
            ['How do you normally edit the contents of an existing Excel chart?', 'Double-click the chart object', 'Press Spacebar', 'Close Excel', 'Rename the workbook', 'A'],
            ['What does the IFERROR function in Excel do?', 'Handles a formula result when it produces an error', 'Deletes a worksheet', 'Creates a chart', 'Changes page orientation', 'A'],
            ['Which of the following is NOT a standard Excel data type/category?', 'Number', 'Date/Time', 'Label/Text', 'Operating System', 'D'],
            ['Which permission generally allows a user to view a file but not edit it?', 'Edit', 'Read-only', 'Owner', 'Administrator', 'B'],
            ['Which is a key consideration when uploading resources to a cloud platform?', 'Use a stable and fast internet connection', 'Always upload during office hours', 'Convert every file to PDF first', 'Never check file names', 'A'],
            ['How can organizations maintain privacy when sharing cloud resources?', 'Share every file publicly', 'Set and manage access permissions', 'Disable all passwords', 'Use only offline files', 'B'],
            ['Which practice helps prevent repetitive strain injuries during computer work?', 'Poor posture', 'Regular breaks and ergonomic posture', 'Working continuously', 'Using maximum screen brightness', 'B'],
            ['What does OSH stand for?', 'Office Software Handling', 'Occupational Safety and Health', 'Online System Hosting', 'Operational Software Hub', 'B'],
            ['Which is an example of an ergonomic consideration for a computer workstation?', 'Proper chair and monitor position', 'Ignoring lighting', 'Keeping keyboard very far away', 'Working in an awkward posture', 'A'],
            ['Which character standard is widely used for multilingual text on the web?', 'ASCII only', 'Unicode', 'Binary only', 'BCD', 'B'],
            ['Why is Bijoy/legacy Bangla text often converted to Unicode for web publishing?', 'For broader compatibility and proper web display', 'To reduce monitor size', 'To remove all punctuation', 'To turn text into an image', 'A'],
            ['Before entering text in an official proposal, why should the correct page layout be selected?', 'To ensure proper page size, margins and orientation', 'To delete the text', 'To change the keyboard language only', 'To increase internet speed', 'A'],
            ['Which Excel function calculates the average of a range?', 'SUM', 'AVERAGE', 'COUNTIF', 'MAX', 'B'],
            ['Which formula correctly calculates the average of cells B1 through B16?', '=AVERAGE(B1:B16)', '=SUM(B1:B16)', '=AVERAGE(B1-B16)', '=AVG(B1:B16)', 'A'],
            ['Which Excel formula can be used to calculate compound interest when principal, rate and periods are known?', 'A = P(1+r)^n - P', 'A = P+r+n', 'A = P/r', 'A = P-n', 'A'],
            ['Which Google service is widely used for cloud storage?', 'Google Drive', 'Google Maps', 'Google Translate', 'Google Meet', 'A'],
            ['What is a background image that allows text to remain readable often called?', 'Watermark/transparent background treatment', 'Mail Merge', 'Cross-reference', 'Pivot Table', 'A'],
            ['Which PowerPoint animation is commonly used to draw attention to text that is already on the slide?', 'Emphasis', 'Entrance', 'Exit', 'Slide Show', 'A'],
            ['Which permission gives a user the ability to modify a shared cloud file?', 'Read-only', 'View', 'Edit', 'None', 'C'],
            ['What is a good practice for protecting confidential workplace information?', 'Use passwords and appropriate access controls', 'Share passwords with everyone', 'Make files public', 'Leave files unlocked', 'A'],
            ['Which tool is primarily used to create calculations and spreadsheets?', 'MS Excel', 'MS Paint', 'Calculator only', 'Notepad', 'A'],
            ['Which feature is useful for changing a document from portrait to landscape?', 'Page Orientation', 'Font Color', 'Word Count', 'Zoom', 'A'],
            ['Which option is safest when sharing a confidential cloud document with a specific colleague?', 'Give access only to the intended colleague', 'Make it public', 'Post it on social media', 'Remove all security', 'A'],
            ['What is the main benefit of taking regular breaks during computer work?', 'Reduces physical strain and fatigue', 'Makes the computer faster', 'Increases file size', 'Deletes errors automatically', 'A'],
            ['Which practice improves text readability over a background image?', 'Use sufficient contrast or a transparent overlay', 'Use the same color for text and image', 'Remove spacing', 'Use very small text', 'A'],
            ['Which Excel function can return a custom result instead of displaying a formula error?', 'IFERROR', 'SUM', 'AVERAGE', 'ROUND', 'A'],

            // 31-100: NSDA Computer Operation Level-3 (COL-3) Competency Standard MCQs
            ['Which keyboard shortcut saves the current document in MS Word, Excel, and PowerPoint?', 'Ctrl + S', 'Ctrl + P', 'Ctrl + C', 'Ctrl + Z', 'A'],
            ['Which MS Word feature is used to send personalized letters to multiple recipients using a data source?', 'Mail Merge', 'Track Changes', 'SmartArt', 'Macros', 'A'],
            ['In MS Word, what is the default file extension for documents created in modern versions?', '.docx', '.pptx', '.xlsx', '.pdf', 'A'],
            ['Which tab in MS Word contains options for Margins, Orientation, and Size?', 'Layout', 'Review', 'Insert', 'View', 'A'],
            ['Which shortcut key creates a page break in MS Word?', 'Ctrl + Enter', 'Shift + Enter', 'Alt + Enter', 'Ctrl + Space', 'A'],
            ['In MS Word, what does Track Changes allow users to do?', 'Monitor and review edits made to a document', 'Automatically translate text', 'Compress images', 'Convert document to audio', 'A'],
            ['Which feature in MS Word automatically generates a list of headings with page numbers?', 'Table of Contents', 'Footnote', 'Header', 'Word Count', 'A'],
            ['What is the keyboard shortcut to undo the last action in MS Office applications?', 'Ctrl + Z', 'Ctrl + Y', 'Ctrl + X', 'Ctrl + V', 'A'],
            ['Which MS Word alignment option aligns text evenly along both the left and right margins?', 'Justify', 'Center', 'Align Left', 'Align Right', 'A'],
            ['Where are Footnotes placed in an MS Word document?', 'At the bottom of the page', 'At the top of the page', 'In a separate workbook', 'In the slide master', 'A'],
            ['In MS Excel, every formula must begin with which symbol?', '=', '+', '-', '#', 'A'],
            ['Which Excel function counts how many cells in a range contain numbers?', 'COUNT', 'SUM', 'AVERAGE', 'LEN', 'A'],
            ['Which Excel function counts cells that meet a specific condition?', 'COUNTIF', 'COUNTA', 'SUM', 'MIN', 'A'],
            ['In MS Excel, what does the $ sign in a cell reference like $A$1 indicate?', 'Absolute cell reference', 'Currency format', 'Error value', 'Comment', 'A'],
            ['Which Excel function searches for a value in the first column of a table and returns a value in the same row?', 'VLOOKUP', 'CONCAT', 'TRIM', 'ROUND', 'A'],
            ['What is the intersection of a row and a column in MS Excel called?', 'Cell', 'Range', 'Workbook', 'Sheet', 'A'],
            ['Which Excel feature summarizes large datasets dynamically by grouping and aggregating data?', 'PivotTable', 'WordArt', 'Watermark', 'Slide Sorter', 'A'],
            ['Which Excel function returns the largest numeric value in a range?', 'MAX', 'MIN', 'AVERAGE', 'COUNT', 'A'],
            ['Which Excel function returns the smallest numeric value in a range?', 'MIN', 'MAX', 'SUM', 'IF', 'A'],
            ['What does the Excel formula =SUM(A1:A5) do?', 'Adds all numbers from cell A1 through A5', 'Multiplies A1 by A5', 'Counts text in A1:A5', 'Finds the average of A1:A5', 'A'],
            ['Which Excel feature highlights cells automatically based on specified rules or values?', 'Conditional Formatting', 'Data Validation', 'Freeze Panes', 'Goal Seek', 'A'],
            ['What does Freeze Panes in MS Excel help with?', 'Keeping header rows or columns visible while scrolling', 'Locking the computer screen', 'Deleting empty rows', 'Encrypting the workbook', 'A'],
            ['Which shortcut key inserts the current date in an Excel cell?', 'Ctrl + ;', 'Ctrl + D', 'Ctrl + T', 'Ctrl + F', 'A'],
            ['Which Excel function removes extra spaces from text except single spaces between words?', 'TRIM', 'CLEAN', 'UPPER', 'LEFT', 'A'],
            ['What error appears in Excel when a formula tries to divide by zero?', '#DIV/0!', '#NAME?', '#REF!', '#VALUE!', 'A'],
            ['In MS PowerPoint, which key starts the Slide Show from the beginning?', 'F5', 'F2', 'F7', 'F12', 'A'],
            ['Which PowerPoint view displays thumbnail images of all slides for easy rearranging?', 'Slide Sorter', 'Outline View', 'Notes Page', 'Reading View', 'A'],
            ['What is a Slide Master in PowerPoint used for?', 'Maintaining consistent layout, fonts, and branding across all slides', 'Recording audio narration', 'Sending emails', 'Calculating formulas', 'A'],
            ['What is the difference between a Transition and an Animation in PowerPoint?', 'Transitions apply between slides; animations apply to objects on a slide', 'Both are identical', 'Transitions apply only to audio', 'Animations delete slides', 'A'],
            ['Which PowerPoint shortcut inserts a new slide?', 'Ctrl + M', 'Ctrl + N', 'Ctrl + S', 'Ctrl + P', 'A'],
            ['Which file format preserves layout and prevents unintended editing when sharing official documents?', 'PDF (.pdf)', 'TXT (.txt)', 'CSV (.csv)', 'TMP (.tmp)', 'A'],
            ['Which keyboard layout/software is commonly used for Unicode Bangla typing with phonetic or standard layout?', 'Avro Keyboard / Bijoy Unicode', 'MS Paint', 'Notepad++ only', 'WinRAR', 'A'],
            ['In Unicode Bangla typing, what is the standard font family commonly used on government websites?', 'Nikosh / SolaimanLipi / Noto Sans Bengali', 'Wingdings', 'Webdings', 'Symbol', 'A'],
            ['Which shortcut key switches keyboard input language in Windows?', 'Alt + Shift or Win + Space', 'Ctrl + Alt + Del', 'F1', 'Esc', 'A'],
            ['What does URL stand for?', 'Uniform Resource Locator', 'Universal Record Link', 'User Resource Library', 'Unified Routing Layer', 'A'],
            ['What does HTTP stand for?', 'Hypertext Transfer Protocol', 'High Text Transmission Process', 'Hybrid Terminal Transfer Path', 'Host Text Tool Protocol', 'A'],
            ['Which protocol ensures encrypted, secure communication between a browser and a website?', 'HTTPS', 'FTP', 'Telnet', 'HTTP', 'A'],
            ['In email communication, what does CC stand for?', 'Carbon Copy', 'Central Copy', 'Confidential Code', 'Client Copy', 'A'],
            ['In email communication, why is BCC used?', 'To hide recipient email addresses from other recipients', 'To attach large files', 'To delete an email', 'To format text as bold', 'A'],
            ['Which of the following is an example of a strong password?', 'Innova@2026#BD!', '123456', 'password', 'abcdef', 'A'],
            ['What is Two-Factor Authentication (2FA)?', 'Requiring two forms of verification before granting account access', 'Using two monitors', 'Saving files in two folders', 'Sending an email twice', 'A'],
            ['What is Phishing in cybersecurity?', 'Fraudulent attempts to steal sensitive information via deceptive emails or sites', 'Compressing large files', 'Installing printer drivers', 'Backing up data to cloud', 'A'],
            ['Which Windows utility helps check and manage running processes and CPU/RAM usage?', 'Task Manager', 'Paint', 'Calculator', 'Sticky Notes', 'A'],
            ['What is the keyboard shortcut to open Task Manager directly in Windows?', 'Ctrl + Shift + Esc', 'Ctrl + C', 'Alt + F4', 'Win + D', 'A'],
            ['Which key combination copies selected files or text to the clipboard?', 'Ctrl + C', 'Ctrl + V', 'Ctrl + X', 'Ctrl + A', 'A'],
            ['Which key combination pastes copied content from the clipboard?', 'Ctrl + V', 'Ctrl + C', 'Ctrl + Z', 'Ctrl + P', 'A'],
            ['Which key combination selects all items in a document or folder?', 'Ctrl + A', 'Ctrl + S', 'Ctrl + F', 'Ctrl + H', 'A'],
            ['What does Ctrl + F do in browsers and MS Office?', 'Opens the Find search bar', 'Closes the window', 'Formats text', 'Prints the page', 'A'],
            ['What does Ctrl + P do in most desktop applications?', 'Opens the Print dialog', 'Pastes text', 'Creates a new folder', 'Minimizes windows', 'A'],
            ['Which device converts physical paper documents into digital images or PDFs?', 'Scanner', 'Plotter', 'Projector', 'Speaker', 'A'],
            ['What is the primary purpose of an Uninterruptible Power Supply (UPS)?', 'Provide backup power and protect hardware from sudden power loss', 'Increase internet bandwidth', 'Cool down the monitor', 'Clean viruses', 'A'],
            ['In OSH, how should the top of a computer monitor be positioned relative to eye level?', 'At or slightly below eye level', 'Far above the head', 'On the floor', 'Sideways behind the chair', 'A'],
            ['What is the recommended viewing distance between a user’s eyes and a computer monitor?', 'About 50–70 cm (arm’s length)', '5 cm', '3 meters', '10 cm', 'A'],
            ['What is the 20-20-20 rule in computer ergonomics?', 'Every 20 minutes, look 20 feet away for 20 seconds', 'Work 20 hours straight', 'Use 20% brightness always', 'Type 20 words per hour', 'A'],
            ['Which fire extinguisher type is safest for electrical equipment fires?', 'CO2 / Dry Chemical Powder', 'Water bucket', 'Wet cloth', 'Foam on live wires', 'A'],
            ['What should you do with loose power cables in a computer lab?', 'Route and secure them neatly away from walkways', 'Leave them across the aisle', 'Cover them with water', 'Pull them by the wire', 'A'],
            ['What does PDF stand for?', 'Portable Document Format', 'Personal Data File', 'Public Document Folder', 'Printable Design Frame', 'A'],
            ['Which storage unit is larger than a Megabyte (MB)?', 'Gigabyte (GB)', 'Kilobyte (KB)', 'Byte', 'Bit', 'A'],
            ['How many bits make 1 Byte?', '8 bits', '4 bits', '16 bits', '2 bits', 'A'],
            ['Which software is used to extract or create .zip compressed archives?', 'Windows Explorer / 7-Zip / WinRAR', 'MS Excel', 'VLC Media Player', 'Notepad', 'A'],
            ['In Google Drive, what does "Anyone with the link" (Viewer) permission do?', 'Allows anyone with the link to view without editing', 'Deletes the file', 'Transfers ownership', 'Allows everyone to delete the file', 'A'],
            ['What is Google Docs primarily used for?', 'Creating and collaborating on online word documents', 'Editing raw audio tracks', 'Managing router firmware', 'Compiling C++ binaries', 'A'],
            ['What is Google Sheets primarily used for?', 'Creating and sharing online spreadsheets', '3D rendering', 'Video editing', 'Antivirus scanning', 'A'],
            ['Which tool in Windows lets you capture a screenshot of a selected screen area?', 'Snipping Tool (Win + Shift + S)', 'Disk Cleanup', 'Device Manager', 'Command Prompt only', 'A'],
            ['Why is regular data backup important in an office environment?', 'Protects against accidental deletion, hardware failure, or ransomware', 'Slows down the computer', 'Increases paper waste', 'Removes software licenses', 'A'],
            ['Which practice is part of professional workplace communication?', 'Using clear, polite, and concise language in emails and reports', 'Using all caps in every message', 'Ignoring deadlines', 'Sharing confidential client data', 'A'],
            ['In MS Word, what does Ctrl + H open?', 'Find and Replace dialog', 'Header & Footer', 'Hyperlink', 'Help', 'A'],
            ['Which Excel function joins text from multiple cells into one text string?', 'CONCAT / CONCATENATE', 'SUM', 'AVERAGE', 'COUNT', 'A'],
            ['Which MS PowerPoint feature controls how one slide moves to the next during a presentation?', 'Slide Transition', 'WordArt', 'SmartArt', 'Header', 'A'],
            ['Before printing a multi-page Excel sheet, what should you check to avoid cut-off columns?', 'Print Preview & Page Break Preview', 'Font Color', 'Slide Master', 'Audio settings', 'A'],
        ];

        $sqs = [
            // 1-20 from attached ICT / Computer Applications Practice Set PDF
            ['Explain the difference between Portrait and Landscape page orientation.', 'Portrait page is vertically oriented and is suitable for normal documents. Landscape page is horizontally oriented and is useful for wide tables, charts or layouts.'],
            ['What is a Cross-reference in MS Word?', 'A Cross-reference is a link/reference to another item or location in the same document, such as a heading, figure, table or page number.'],
            ['Write two common uses of PowerPoint animations.', 'Animations can make text/objects enter, exit, emphasize important content, or move along a path.'],
            ['How do you edit a chart in MS Excel?', 'Select or double-click the chart object to activate chart tools, then modify data, chart type, labels, title or formatting.'],
            ['What is the purpose of the IFERROR function in Excel?', 'IFERROR(value, value_if_error) returns an alternative value when a formula produces an error.'],
            ['Mention four common Excel data types/categories.', 'Common categories include Number, Text/Label, Date/Time and logical/Boolean values.'],
            ['What is the difference between Edit and Read-only permission?', 'Edit allows a user to change the file; Read-only allows viewing without changing the original content.'],
            ['Mention three good practices when uploading files to a cloud platform.', 'Use a stable internet connection, verify file names/formats and check that the upload completed successfully.'],
            ['How can an organization protect privacy while sharing cloud resources?', 'Use least-privilege access, strong passwords/MFA where available, and share files only with intended users.'],
            ['What is an ergonomic workstation?', 'A workstation arranged to reduce physical strain, with suitable chair/desk height, monitor position, keyboard/mouse placement and posture.'],
            ['What measures help prevent repetitive strain injuries?', 'Take regular short breaks, maintain neutral posture, position keyboard/mouse properly and avoid prolonged repetitive movements.'],
            ['What does OSH mean and why is it important?', 'OSH means Occupational Safety and Health. It helps prevent workplace injuries, hazards and health problems.'],
            ['Why is Unicode important for web publishing of Bangla text?', 'Unicode provides a standardized character encoding that supports Bangla and many other languages across modern systems and websites.'],
            ['How can Bijoy/legacy Bangla text be prepared for Unicode-based web publishing?', 'Convert the legacy encoded text using a reliable Bijoy-to-Unicode converter, then proofread and verify the Bangla rendering before publishing.'],
            ['Why should the correct page layout be selected before preparing an official proposal?', 'It ensures correct paper size, margins, orientation and printable layout, producing a professional and consistent document.'],
            ['How do you calculate an average in Excel? Give an example.', 'Use =AVERAGE(range). Example: =AVERAGE(B1:B16).'],
            ['How can compound interest be calculated in Excel?', 'For principal P, annual rate r (decimal), and n periods: Amount = P(1+r)^n; Compound Interest = Amount - P. This can be written as an Excel formula using cell references.'],
            ['What is Google Drive and what is it used for?', 'Google Drive is a cloud storage service used to store, access, organize and share files online.'],
            ['How can you keep text readable when using a background image?', 'Use adequate contrast, reduce image opacity/brightness, add a semi-transparent overlay, or apply a watermark-style treatment behind the text.'],
            ['Why is confidentiality of workplace information important?', 'It protects sensitive business and personal information from unauthorized access, disclosure or misuse and helps maintain trust and compliance with workplace policies.'],

            // 21-50: NSDA COL-3 Competency Standard SQs
            ['What is Mail Merge in MS Word and when is it used?', 'Mail Merge combines a template document with a data source (such as Excel) to generate personalized letters, certificates, or labels for many recipients at once.'],
            ['What is the difference between Save and Save As?', 'Save updates the current file in its existing location and name, whereas Save As creates a new copy with a different name, location, or file format.'],
            ['How do you insert a Table of Contents in MS Word?', 'Apply Heading styles (Heading 1, Heading 2) to section titles, then go to References > Table of Contents and choose a built-in style.'],
            ['What is an Absolute Cell Reference in MS Excel? Give an example.', 'An absolute cell reference locks the row and/or column using $ signs so it does not change when copied. Example: $A$1.'],
            ['Explain the difference between COUNT and COUNTA in Excel.', 'COUNT counts only cells containing numeric values, whereas COUNTA counts all non-empty cells including text and numbers.'],
            ['What is VLOOKUP used for in MS Excel?', 'VLOOKUP searches for a lookup value in the first column of a table array and returns a corresponding value from a specified column in the same row.'],
            ['What is Conditional Formatting in MS Excel?', 'Conditional Formatting automatically changes cell appearance (colors, icons, data bars) based on rules or cell values.'],
            ['Why do we use Freeze Panes in large Excel spreadsheets?', 'Freeze Panes keeps header rows or key columns visible on screen while scrolling through large datasets.'],
            ['What is a PivotTable in MS Excel?', 'A PivotTable is an interactive tool used to summarize, group, filter, and analyze large datasets without writing complex formulas.'],
            ['What is the difference between CC and BCC in an email?', 'CC (Carbon Copy) shows all recipients’ email addresses to everyone, while BCC (Blind Carbon Copy) hides BCC recipients from other recipients.'],
            ['What is a Slide Master in PowerPoint?', 'Slide Master is the top-level slide template that controls global fonts, colors, logos, and layouts across an entire presentation.'],
            ['Differentiate between Slide Transitions and Animations in PowerPoint.', 'Transitions control visual effects when moving from one slide to the next, while animations control movement/appearance of individual objects on a slide.'],
            ['What is Two-Factor Authentication (2FA) and why is it recommended?', '2FA adds a second verification step (such as an OTP or authenticator app) beyond a password, greatly reducing unauthorized account access.'],
            ['What is Phishing and how can you avoid it?', 'Phishing uses fake emails or websites to steal credentials or financial info. Avoid it by verifying sender addresses, not clicking suspicious links, and checking HTTPS URLs.'],
            ['What is the 20-20-20 rule for eye safety?', 'Every 20 minutes of screen work, look at an object at least 20 feet away for 20 seconds to reduce digital eye strain.'],
            ['Mention three essential ergonomic rules for sitting at a computer desk.', 'Keep feet flat on the floor, maintain an upright supported back, and position the monitor at or slightly below eye level at arm’s length.'],
            ['What is the function of a UPS in a computer workstation?', 'A UPS provides temporary battery backup during power outages and protects hardware from voltage surges, preventing data loss.'],
            ['How do you compress files into a ZIP archive in Windows?', 'Select the files or folder, right-click, choose Compress to ZIP file (or Send to > Compressed zipped folder).'],
            ['What is the difference between hardware and software?', 'Hardware refers to physical computer components (CPU, monitor, keyboard), while software refers to programs and operating systems that run on hardware.'],
            ['What is an Operating System? Give two examples.', 'An Operating System manages computer hardware, files, and applications. Examples: Microsoft Windows, Linux (Ubuntu), macOS.'],
            ['What is the difference between RAM and ROM?', 'RAM is volatile temporary memory used for active programs, while ROM is non-volatile permanent memory storing startup firmware.'],
            ['How do you check Print Preview before printing a document?', 'Press Ctrl + P or go to File > Print to inspect page breaks, margins, orientation, and scaling before printing.'],
            ['What is a PDF file and why is it preferred for official sharing?', 'PDF (Portable Document Format) preserves exact fonts, formatting, and layout across all devices and operating systems.'],
            ['How do you recover an accidentally deleted file in Windows?', 'Open the Recycle Bin from the Desktop, select the deleted file, right-click, and choose Restore.'],
            ['What is the purpose of Task Manager in Windows?', 'Task Manager monitors running applications, CPU, memory, and disk usage, and allows closing unresponsive programs.'],
            ['Mention three good practices for file and folder management.', 'Use clear descriptive names, organize files into logical hierarchical folders, and maintain regular backups.'],
            ['What is Cloud Computing / Cloud Storage? Give two examples.', 'Cloud storage saves data on remote internet servers accessible from anywhere. Examples: Google Drive, Microsoft OneDrive.'],
            ['What is the role of antivirus software and Windows Defender?', 'Antivirus software detects, blocks, and removes malware, viruses, and ransomware to keep the system and data secure.'],
            ['How do you insert a Header and Footer in MS Word?', 'Go to the Insert tab, select Header or Footer, choose a style, and enter document titles, dates, or page numbers.'],
            ['Why is proper cable management important in an office or computer lab?', 'Proper cable management prevents tripping hazards, protects cables from damage, and keeps the workspace safe and organized.'],
        ];

        $now = now();
        $rows = [];

        foreach ($mcqs as $m) {
            $rows[] = [
                'course_id' => $courseId,
                'type' => 'mcq',
                'question' => $m[0],
                'option_a' => $m[1],
                'option_b' => $m[2],
                'option_c' => $m[3],
                'option_d' => $m[4],
                'correct_option' => $m[5],
                'answer_text' => null,
                'marks' => 1,
                'is_active' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach ($sqs as $s) {
            $rows[] = [
                'course_id' => $courseId,
                'type' => 'sq',
                'question' => $s[0],
                'option_a' => null,
                'option_b' => null,
                'option_c' => null,
                'option_d' => null,
                'correct_option' => null,
                'answer_text' => $s[1],
                'marks' => 2,
                'is_active' => 1,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach (array_chunk($rows, 50) as $chunk) {
            DB::table('course_questions')->insert($chunk);
        }
    }
}
