<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ComputerOperationL3TrainingMaterialsSeeder extends Seeder
{
    public function run(): void
    {
        $course = DB::table('courses')
            ->where('id', 26)
            ->orWhere('name', 'like', '%Computer Operat%Level%3%')
            ->first();

        if (!$course) {
            return;
        }

        $courseId = (int) $course->id;
        $now = now();

        // Format: [class_number, module_bn, module_en, title_bn, title_en, drive_id, outcomes, theory, practical, oral, checklist]
        $classes = [
            [1, 'মডিউল ১ — বেসিক কম্পিউটার ব্যবহার', 'Module 1 — Basic Computer Operation', 'কম্পিউটারের পরিচিতি ও হার্ডওয়্যার', 'Introduction to Computer & Hardware', '1OrixaD3T7DvCvzbZFPmp0FwdqX2QEI5S',
             "• কম্পিউটারের সংজ্ঞা, ৪টি মৌলিক কাজ (ইনপুট-প্রসেস-আউটপুট-স্টোরেজ) ও ব্যবহার বলতে পারবে।\n• CPU, RAM, ROM, মাদারবোর্ড, HDD/SSD, ইনপুট-আউটপুট ও স্টোরেজ ডিভাইস শনাক্ত করতে পারবে।",
             "কম্পিউটারের মৌলিক ধারণা, সিস্টেম ইউনিট, CPU, মাদারবোর্ড, RAM vs ROM, পাওয়ার সাপ্লাই, ইনপুট (কিবোর্ড, মাউস, স্ক্যানার, মাইক্রোফোন) ও আউটপুট (মনিটর, প্রিন্টার, স্পিকার, প্রজেক্টর) এবং স্টোরেজ ডিভাইস।",
             "কাজ-ক: ল্যাবের ডেস্কটপ/ল্যাপটপের হার্ডওয়্যার উপাদান শনাক্ত করে খাতায় লিখা।\nকাজ-খ: ইনপুট ও আউটপুট ডিভাইস শ্রেণিবদ্ধ করা।\nকাজ-গ: পেনড্রাইভ/USB নিরাপদভাবে সংযোগ ও Safely Remove অনুশীলন।",
             "১. কম্পিউটার কী ও এর ৪টি মৌলিক কাজ কী কী?\n২. RAM ও ROM-এর মধ্যে পার্থক্য কী?\n৩. তিনটি ইনপুট ও তিনটি আউটপুট ডিভাইসের নাম বলুন।",
             "☐ প্রধান হার্ডওয়্যার শনাক্ত করতে পারে\n☐ ইনপুট/আউটপুট আলাদা করতে পারে\n☐ USB নিরাপদে ব্যবহার করতে পারে"],

            [2, 'মডিউল ১ — বেসিক কম্পিউটার ব্যবহার', 'Module 1 — Basic Computer Operation', 'অপারেটিং সিস্টেম ও ডেস্কটপ', 'Operating System & Desktop Environment', '1xYIzeGpB89jujI6AxRveMUFEcNIR9Y7P',
             "• অপারেটিং সিস্টেম (Windows)-এর কাজ ও ডেস্কটপ আইকন, টাস্কবার, স্টার্ট মেনু ব্যবহার করতে পারবে।\n• কম্পিউটার সঠিকভাবে চালু (Boot), রিস্টার্ট, স্লিপ ও শাটডাউন করতে পারবে।",
             "অপারেটিং সিস্টেমের ভূমিকা, Windows ডেস্কটপ, Taskbar, Start Menu, System Tray, Recycle Bin, শর্টকাট ও নিরাপদ Shut Down / Restart পদ্ধতি।",
             "কাজ-ক: Start Menu ও Taskbar কাস্টমাইজ করা এবং ঘড়ি/তারিখ ও সাউন্ড সেটিংস দেখা।\nকাজ-খ: ডেস্কটপে শর্টকাট তৈরি, রিফ্রেশ ও সিস্টেম স্পেসিফিকেশন (RAM, CPU) পরীক্ষা।",
             "১. অপারেটিং সিস্টেম কী? দুটি উদাহরণ দিন।\n২. Sleep ও Shut Down-এর পার্থক্য কী?\n৩. Recycle Bin কী কাজে লাগে?",
             "☐ সঠিকভাবে PC অন/অফ করতে পারে\n☐ টাস্কবার ও স্টার্ট মেনু ব্যবহার করতে পারে"],

            [3, 'মডিউল ১ — বেসিক কম্পিউটার ব্যবহার', 'Module 1 — Basic Computer Operation', 'ফাইল, ফোল্ডার ও ইউজার অ্যাকাউন্ট', 'File, Folder & User Account Management', '1-MO2DIw9gGyHmjSPnl3hm4B_TlRPAAm5',
             "• File Explorer ব্যবহার করে ফাইল-ফোল্ডার তৈরি, রিনেম, কপি, মুভ, ডিলিট ও রিস্টোর করতে পারবে।\n• Windows User Account (Standard/Admin) ও পাসওয়ার্ড সেটিংস বুঝতে পারবে।",
             "ফাইল ও ফোল্ডারের ধারণা, File Extension (.docx, .xlsx, .pdf, .jpg), File Explorer নেভিগেশন, Search, Zip/Compress এবং Windows User Account ও নিরাপত্তা।",
             "কাজ-ক: নিজের নামে ফোল্ডার ও সাব-ফোল্ডার তৈরি করে ফাইল কপি, মুভ ও রিনেম করা।\nকাজ-খ: ফাইল ডিলিট করে Recycle Bin থেকে Restore করা ও পাসওয়ার্ড পরিবর্তন দেখা।",
             "১. ফাইল ও ফোল্ডারের পার্থক্য কী?\n২. Shift+Delete এবং সাধারণ Delete-এর পার্থক্য কী?\n৩. Standard ও Administrator অ্যাকাউন্টের পার্থক্য কী?",
             "☐ ফোল্ডার স্ট্রাকচার তৈরি করতে পারে\n☐ ফাইল কপি/মুভ/রিস্টোর করতে পারে"],

            [4, 'মডিউল ২ — বাংলা ও ইংরেজি টাইপিং', 'Module 2 — Bangla & English Typing', 'ওয়ার্ড ও টাইপিং ফান্ডামেন্টাল', 'Keyboard Layout & Typing Fundamentals', '1UYOlbbJSgshukVA52aOc06ZJUZS4lJs4',
             "• সঠিক বসার ভঙ্গি (Ergonomics), হোম-রো (ASDF JKL;) ও ১০ আঙুলের অবস্থান বুঝতে পারবে।\n• কিবোর্ডের ফাংশন, মডিফায়ার (Ctrl, Alt, Shift) ও বিশেষ কীগুলোর ব্যবহার জানবে।",
             "টাচ টাইপিং পরিচিতি, কিবোর্ডের অংশসমূহ (Alphanumeric, Numeric Pad, Function Keys, Modifier Keys), Home Row পজিশন এবং আঙুলের দায়িত্ব।",
             "কাজ-ক: Home Row-তে আঙুল রেখে না দেখে ASDF JKL; টাইপিং অনুশীলন।\nকাজ-খ: Caps Lock, Shift, Backspace, Delete ও Tab কী-এর সঠিক ব্যবহার।",
             "১. Home Row কীগুলো কী কী?\n২. Backspace ও Delete কী-এর মধ্যে পার্থক্য কী?\n৩. টাইপিংয়ের সময় সঠিক বসার ভঙ্গি কেমন হওয়া উচিত?",
             "☐ হোম-রো পজিশনে আঙুল রাখতে পারে\n☐ প্রধান মডিফায়ার কী ব্যবহার করতে পারে"],

            [5, 'মডিউল ২ — বাংলা ও ইংরেজি টাইপিং', 'Module 2 — Bangla & English Typing', 'ইংরেজি টাইপিং অনুশীলন', 'English Touch Typing Practice', '1J6_PBA_WyTbZqhNXlhjC983TeztFRG8O',
             "• নির্ভুলভাবে ইংরেজি অনুচ্ছেদ টাইপ করতে পারবে এবং WPM ও Accuracy পরিমাপ করতে পারবে।",
             "ইংরেজি টাচ টাইপিং কৌশল, Upper/Bottom Row কী, Punctuation মার্কস, WPM (Words Per Minute) ও Net Speed হিসাব।",
             "কাজ-ক: টাইপিং সফটওয়্যার/অনলাইন টুলে ১৫ মিনিট ইংরেজি অনুচ্ছেদ টাইপিং ও WPM রেকর্ড।\nকাজ-খ: ক্যাপিটাল লেটার ও যতিচিহ্নসহ ১০০ শব্দের প্যাসেজ টাইপ করা।",
             "১. WPM বলতে কী বোঝায়?\n২. NSDA Level-3 ইংরেজি টাইপিংয়ে ন্যূনতম কত WPM প্রয়োজন?\n৩. স্পিডের চেয়ে Accuracy কেন গুরুত্বপূর্ণ?",
             "☐ না দেখে ইংরেজি টাইপ করতে পারে\n☐ ন্যূনতম নির্ভুলতা বজায় রাখে"],

            [6, 'মডিউল ২ — বাংলা ও ইংরেজি টাইপিং', 'Module 2 — Bangla & English Typing', 'বাংলা টাইপিং (অভ্র ফোনেটিক)', 'Bangla Typing (Avro Phonetic)', '1A9IrIboby92Mb7FDjBLV5Nsf5Zt6MWUA',
             "• Avro Keyboard দিয়ে ইউনিকোড বাংলা ও যুক্তবর্ণ নির্ভুলভাবে টাইপ করতে পারবে।",
             "Unicode বাংলা ফন্ট (Nikosh, Kalpurush, SolaimanLipi), Avro Phonetic নিয়মাবলি, স্বরবর্ণ, ব্যঞ্জনবর্ণ, কার-ফলা ও যুক্তাক্ষর (ক্ষ, জ্ঞ, ত্ত, ন্ত, ঙ্গ)।",
             "কাজ-ক: Avro দিয়ে নিজের পরিচয় ও ৫টি যুক্তবর্ণসহ একটি বাংলা আবেদনপত্র টাইপ করা।\nকাজ-খ: F12 শর্টকাট দিয়ে English/Bangla লেআউট সুইচিং অনুশীলন।",
             "১. Unicode বাংলা ফন্টের সুবিধা কী?\n২. অভ্র-তে 'ক্ষ' ও 'জ্ঞ' কীভাবে লিখতে হয়?\n৩. অভ্র ও বিজয়ের মূল পার্থক্য কী?",
             "☐ অভ্র দিয়ে বাংলা টাইপ করতে পারে\n☐ সাধারণ যুক্তবর্ণ লিখতে পারে"],

            [7, 'মডিউল ২ — বাংলা ও ইংরেজি টাইপিং', 'Module 2 — Bangla & English Typing', 'বাংলা টাইপিং (বিজয় বায়ান্ন)', 'Bangla Typing (Bijoy Bayanno)', '1GQTyz-1Yj-GLnKCXW--pTNEq6sP6buBO',
             "• Bijoy Bayanno (Classic ও Unicode) ব্যবহার করে SutonnyMJ ফন্টে বাংলা টাইপ করতে পারবে।",
             "Bijoy লেআউট পরিচিতি, Ctrl+Alt+B / Ctrl+Alt+V শর্টকাট, SutonnyMJ (ANSI) vs Nikosh (Unicode), লিঙ্ক কী (G) দিয়ে যুক্তবর্ণ গঠন।",
             "কাজ-ক: SutonnyMJ ফন্টে বিজয় কী-বোর্ডে ১০ লাইনের একটি অফিসিয়াল নোটিশ টাইপ করা।\nকাজ-খ: হসন্ত ও যুক্তাক্ষর (ক্ত, স্ত, ন্দ, প্র, ক্র) অনুশীলন।",
             "১. Bijoy Classic মোডে কোন ফন্ট ব্যবহৃত হয়?\n২. Bijoy-তে যুক্তবর্ণ তৈরিতে কোন কী লিঙ্ক হিসেবে কাজ করে?\n৩. বিজয় চালু/বন্ধ করার শর্টকাট কী কী?",
             "☐ Bijoy লেআউটে টাইপ করতে পারে\n☐ G কী দিয়ে যুক্তবর্ণ তৈরি করতে পারে"],

            [8, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'ওয়ার্ড ইন্টারফেস ও ডকুমেন্ট তৈরি', 'Word Interface & Document Creation', '1OTgDLz7zv6wsW4W0EOX_ffykv2Fny-mk',
             "• MS Word-এর Ribbon, Quick Access Toolbar, Ruler, Status Bar ব্যবহার করে নতুন ডকুমেন্ট তৈরি ও সেভ করতে পারবে।",
             "MS Word UI পরিচিতি, Tabs & Groups, Blank Document vs Template, Save vs Save As, Undo/Redo ও Cut/Copy/Paste।",
             "কাজ-ক: নতুন ডকুমেন্ট তৈরি করে 'My_First_Doc.docx' নামে সেভ করা।\nকাজ-খ: Quick Access Toolbar-এ Save, Undo, Print Preview পিন করা।",
             "১. Save এবং Save As-এর পার্থক্য কী?\n২. MS Word ফাইলের ডিফল্ট এক্সটেনশন কী?\n৩. Cut ও Copy-এর পার্থক্য কী?",
             "☐ ওয়ার্ড ইন্টারফেস ব্যবহার করতে পারে\n☐ ডকুমেন্ট তৈরি ও সেভ করতে পারে"],

            [9, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'টেক্সট ও প্যারাগ্রাফ ফরম্যাটিং', 'Text & Paragraph Formatting', '1x_bCZFET024oG5-ifZs4I1InSovknQxm',
             "• Font, Size, Color, Bold/Italic/Underline, Alignment, Line Spacing ও Indentation প্রয়োগ করতে পারবে।",
             "Character Formatting (Font, Case, Subscript/Superscript, Format Painter) এবং Paragraph Formatting (Left/Center/Right/Justify, Line & Paragraph Spacing)।",
             "কাজ-ক: একটি অফিসিয়াল লেটারে ফন্ট, সাইজ, লাইন স্পেসিং (1.15/1.5) ও Justify অ্যালাইনমেন্ট প্রয়োগ করা।\nকাজ-খ: Format Painter দিয়ে এক প্যারাগ্রাফের স্টাইল অন্য প্যারাগ্রাফে কপি করা।",
             "১. Format Painter-এর কাজ কী?\n২. Justify অ্যালাইনমেন্ট কখন ব্যবহৃত হয়?\n৩. Superscript (x²) ও Subscript (H₂O) শর্টকাট কী কী?",
             "☐ ফন্ট ও প্যারাগ্রাফ ফরম্যাট করতে পারে\n☐ Format Painter ব্যবহার করতে পারে"],

            [10, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'পেজ সেটআপ ও লেআউট', 'Page Setup & Layout', '1WfHjdHL93BIN8MKDjIz7mEmu4WZQEvs_',
             "• Paper Size (A4/Letter), Margins, Orientation (Portrait/Landscape), Columns ও Page Break সেট করতে পারবে।",
             "Page Setup ডায়ালগ বক্স, Margin ধরন (Normal, Narrow, Custom), Portrait vs Landscape, Page Break vs Section Break এবং Watermark।",
             "কাজ-ক: A4 পেজ সাইজ, 1-inch মার্জিন ও Landscape/Portrait সেট করে ২-কলাম নিউজলেটার তৈরি।\nকাজ-খ: Section Break দিয়ে একই ডকুমেন্টে Portrait ও Landscape পেজ রাখা।",
             "১. A4 ও Letter পেজের ব্যবহারিক পার্থক্য কী?\n২. Page Break ও Section Break-এর পার্থক্য কী?\n৩. কলাম লেআউট কোথায় ব্যবহৃত হয়?",
             "☐ মার্জিন, ওরিয়েন্টেশন ও পেজ সাইজ সেট করতে পারে\n☐ ব্রেক ব্যবহার করতে পারে"],

            [11, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'টেবিল তৈরি ও ডিজাইন', 'Tables & Table Formatting', '1cS5kfQwrlR1V9hNhMTDTq6D8BFWWtSMr',
             "• MS Word-এ Table তৈরি, Row/Column যোগ-বিয়োগ, Merge/Split Cells ও Table Design করতে পারবে।",
             "Insert Table, Draw Table, Merge Cells, Split Cells, Cell Alignment, Shading, Borders, Repeat Header Rows ও Basic Table Formula (SUM)।",
             "কাজ-ক: ৫ কলাম ও ৬ সারির একটি শিক্ষার্থী রুটিন/মার্কশিট টেবিল তৈরি ও হেডার মার্জ করা।\nকাজ-খ: টেবিলের সেল শেডিং, বর্ডার ও অটোফিট প্রয়োগ করা।",
             "১. Merge Cells ও Split Cells বলতে কী বোঝায়?\n২. লম্বা টেবিলের হেডার প্রতিটি পেজে দেখানোর অপশন কোনটি?\n৩. Tab কী প্রেস করলে টেবিলে কী হয়?",
             "☐ টেবিল তৈরি ও মার্জ/স্প্লিট করতে পারে\n☐ বর্ডার ও শেডিং দিতে পারে"],

            [12, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'ইমেজ, শেপস ও অবজেক্ট', 'Images, Shapes & SmartArt', '17lcFzHGWvENwH5BYHSCozfRwfErREDA_',
             "• ডকুমেন্টে Picture, Shapes, Icons, SmartArt ও Text Box যুক্ত করে Wrap Text দিয়ে পজিশন ঠিক করতে পারবে।",
             "Insert Picture, Crop, Picture Styles, Text Wrapping (Square, Tight, In Front of Text, Behind Text), Shapes Grouping ও SmartArt ডায়াগ্রাম।",
             "কাজ-ক: একটি প্রতিষ্ঠানের অর্গানোগ্রাম SmartArt দিয়ে তৈরি করা।\nকাজ-খ: ছবি ইনসার্ট করে Square Wrap Text ও ক্যাপশনসহ সাজানো।",
             "১. ছবি সহজে সরানোর জন্য কোন Text Wrap সবচেয়ে বেশি ব্যবহৃত হয়?\n২. SmartArt কী কাজে ব্যবহৃত হয়?\n৩. একাধিক Shape একসাথে Group করা হয় কেন?",
             "☐ ছবি ইনসার্ট ও Wrap Text করতে পারে\n☐ Shapes ও SmartArt ব্যবহার করতে পারে"],

            [13, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'হেডার, ফুটার ও পেজ নম্বর', 'Header, Footer & Page Numbers', '1sjYunHbzKbkr7J4MVXuCo2O567M0aE3v',
             "• ডকুমেন্টে Header, Footer, Page Number ও Different First Page সেট করতে পারবে।",
             "Header & Footer এরিয়া, Page Number ফরম্যাট (Top/Bottom, Roman/Numeric), Different First Page, Different Odd & Even Pages।",
             "কাজ-ক: ৩ পৃষ্ঠার রিপোর্টে প্রতিষ্ঠানের নাম Header-এ এবং 'Page X of Y' Footer-এ যুক্ত করা।\nকাজ-খ: প্রথম কভার পেজে হেডার/ফুটার লুকানো (Different First Page)।",
             "১. Header ও Footer কোথায় প্রদর্শিত হয়?\n২. প্রথম পেজে পেজ নম্বর না দেখাতে চাইলে কোন অপশন ব্যবহার করবেন?",
             "☐ হেডার-ফুটার ও পেজ নম্বর যুক্ত করতে পারে"],

            [14, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'স্টাইলস ও প্রফেশনাল ফরম্যাটিং', 'Styles & Table of Contents', '12Nhgs8Vm-_lkZfagGlidNp1EifIiSfGe',
             "• Heading Styles (Heading 1, 2, 3) ব্যবহার করে স্বয়ংক্রিয় Table of Contents (সূচিপত্র) তৈরি করতে পারবে।",
             "Built-in Styles, Modify Style, Navigation Pane ও Automatic Table of Contents (References Tab)।",
             "কাজ-ক: একটি প্রজেক্ট রিপোর্টে Heading 1 ও Heading 2 প্রয়োগ করে অটোমেটিক সূচিপত্র তৈরি ও আপডেট করা।",
             "১. Automatic Table of Contents তৈরির পূর্বশর্ত কী?\n২. ডকুমেন্ট এডিট করার পর সূচিপত্র কীভাবে আপডেট করতে হয়?",
             "☐ Heading Styles প্রয়োগ করতে পারে\n☐ Automatic TOC তৈরি করতে পারে"],

            [15, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'বুলেট, নাম্বারিং ও পেজ বর্ডার', 'Bullets, Numbering & Page Borders', null,
             "• Bulleted, Numbered ও Multilevel List এবং Paragraph/Page Borders ও Watermark ব্যবহার করতে পারবে।",
             "Bullets, Numbering, Multilevel List (1, 1.1, a), Borders & Shading এবং Custom Text/Image Watermark।",
             "কাজ-ক: একটি কোর্স কারিকুলাম Multilevel List দিয়ে সাজানো এবং ডকুমেন্টে 'CONFIDENTIAL' Watermark দেওয়া।",
             "১. Multilevel List কোথায় ব্যবহৃত হয়?\n২. Watermark কী ও কেন দেওয়া হয়?",
             "☐ Multilevel List তৈরি করতে পারে\n☐ Watermark ও Page Border দিতে পারে"],

            [16, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'মেইল মার্জ (Mail Merge)', 'Mail Merge for Bulk Letters & Labels', '1Eng_zAyEdrX2y3doq2PLYoqZS0IqyL0c',
             "• Mail Merge ব্যবহার করে Excel/Word ডেটা সোর্স থেকে একাধিক ব্যক্তির জন্য আলাদা চিঠি বা সার্টিফিকেট তৈরি করতে পারবে।",
             "Mail Merge-এর ৫টি ধাপ: Main Document, Recipient List (Excel/Word), Insert Merge Fields, Preview Results এবং Finish & Merge।",
             "কাজ-ক: ১০ জন শিক্ষার্থীর নামের একটি Excel তালিকা যুক্ত করে আমন্ত্রণপত্র/আইডি লেবেল মার্জ করা।",
             "১. Mail Merge কী কাজে ব্যবহৃত হয়?\n২. Mail Merge-এ ডেটা সোর্স হিসেবে কোন ফাইল ব্যবহার করা যায়?",
             "☐ ডেটা সোর্স সংযুক্ত করতে পারে\n☐ Merge Field বসিয়ে ডকুমেন্ট মার্জ করতে পারে"],

            [17, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'ফাইন্ড, রিপ্লেস ও প্রুফিং', 'Find, Replace & Proofing Tools', '1UbkYTPHoWj-VB1zV5WwPlogkgJB8YcGJ',
             "• Find & Replace (Ctrl+F, Ctrl+H), Spelling & Grammar Check (F7), Word Count ও Thesaurus ব্যবহার করতে পারবে।",
             "Find & Replace (Match Case, Wildcards), Spelling & Grammar, AutoCorrect অপশন, Thesaurus এবং Word Count।",
             "কাজ-ক: একটি ডকুমেন্টে নির্দিষ্ট শব্দ খুঁজে Replace All করা এবং F7 দিয়ে বানান সংশোধন।",
             "১. Find এবং Replace-এর শর্টকাট কী কী?\n২. Spelling & Grammar চেকের ফাংশন কী কোনটি?",
             "☐ Find & Replace করতে পারে\n☐ বানান ও শব্দ সংখ্যা যাচাই করতে পারে"],

            [18, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'ট্র্যাক চেঞ্জেস ও কমেন্টস', 'Track Changes & Comments', '1kkePGo-0AOu_3LC1YAzoXoARXphLqoO0',
             "• ডকুমেন্ট রিভিউয়ের জন্য Track Changes চালু, Comments যোগ এবং Accept/Reject Changes করতে পারবে।",
             "Review Tab, New Comment, Reply/Resolve, Track Changes, Simple Markup vs All Markup, Accept/Reject Changes।",
             "কাজ-ক: একটি নমুনা ডকুমেন্টে Track Changes অন করে এডিট ও কমেন্ট যোগ করা, এরপর কিছু পরিবর্তন Accept ও কিছু Reject করা।",
             "১. Track Changes কখন ব্যবহৃত হয়?\n২. পরিবর্তন স্থায়ীভাবে গ্রহণ বা বাতিল করার অপশন কী?",
             "☐ Track Changes চালু/বন্ধ করতে পারে\n☐ Comment ও Accept/Reject ব্যবহার করতে পারে"],

            [19, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'ডকুমেন্ট প্রোটেকশন ও নিরাপত্তা', 'Document Protection & Security', '1Wo55AQj17eQz0wSrisMQK1XrY_Ey9q9f',
             "• ডকুমেন্টে Encrypt with Password, Restrict Editing ও Mark as Final সেট করতে পারবে।",
             "File > Info > Protect Document: Encrypt with Password, Restrict Editing (Read-only/Form filling), Inspect Document (Personal Info মুছা)।",
             "কাজ-ক: একটি ডকুমেন্টে ওপেনিং পাসওয়ার্ড সেট করা এবং অপর একটিতে Restrict Editing চালু করা।",
             "১. Encrypt with Password এবং Restrict Editing-এর পার্থক্য কী?\n২. ডকুমেন্টের পাসওয়ার্ড ভুলে গেলে কি রিকভার করা সহজ?",
             "☐ পাসওয়ার্ড প্রোটেকশন দিতে পারে\n☐ Restrict Editing প্রয়োগ করতে পারে"],

            [20, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'সেভ, পিডিএফ ও প্রিন্টিং', 'Export to PDF & Printing Setup', '1HhSucpuY-gsrR2ZIyYcMyg6aEjK86BaO',
             "• ডকুমেন্টকে PDF-এ এক্সপোর্ট, Print Preview দেখে নির্দিষ্ট পেজ/কপি ও Duplex প্রিন্টিং সেটআপ করতে পারবে।",
             "Save As PDF / Export PDF, Print Settings (Printer নির্বাচন, Custom Pages যেমন 1-3,5, Both Sides, Portrait/Landscape, Copies)।",
             "কাজ-ক: একটি ৫ পেজের ডকুমেন্ট থেকে শুধু ২-৪ নং পেজ PDF হিসেবে এক্সপোর্ট করা ও Print Preview সেটআপ করা।",
             "১. ডকুমেন্ট শেয়ারের জন্য Word-এর বদলে PDF কেন বেশি ব্যবহৃত হয়?\n২. Print Preview-র শর্টকাট কী কী (Ctrl+P)?",
             "☐ PDF এক্সপোর্ট করতে পারে\n☐ কাস্টম পেজ রেঞ্জ প্রিন্ট সেট করতে পারে"],

            [21, 'মডিউল ৩ — ওয়ার্ড প্রসেসিং (MS Word)', 'Module 3 — Word Processing (MS Word)', 'ওয়ার্ড ও টাইপিং প্র্যাকটিক্যাল অ্যাসেসমেন্ট', 'MS Word & Typing Comprehensive Practical', '19-j2FKPb7yASPO1MwKMMrdzFISg3C7Q9',
             "• বাস্তব অফিসিয়াল কাজ (CV/Bio-data, অফিসিয়াল নোটিশ বা রিপোর্ট) বাংলা ও ইংরেজিতে নির্ভুলভাবে তৈরি ও প্রিন্ট-রেডি করতে পারবে।",
             "MS Word-এর সব টুলস সমন্বিত রিভিউ: টাইপিং স্পিড, পেজ সেটআপ, টেবিল, ছবি, হেডার-ফুটার ও PDF এক্সপোর্ট।",
             "কাজ-ক: প্রফেশনাল CV (ইংরেজিতে) তৈরি করে PDF সেভ করা।\nকাজ-খ: প্রতিষ্ঠানের লোগো, টেবিল ও হেডার-ফুটারসহ একটি বাংলা অফিসিয়াল নোটিশ তৈরি।",
             "১. একটি প্রফেশনাল CV-তে কী কী অংশ থাকা উচিত?\n২. প্রিন্ট করার আগে কোন বিষয়গুলো যাচাই করতে হয়?",
             "☐ প্রফেশনাল CV তৈরি করতে পারে\n☐ সম্পূর্ণ প্রিন্ট-রেডি বাংলা/ইংরেজি ডকুমেন্ট তৈরি করতে পারে"],

            [22, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'এক্সেল ফান্ডামেন্টালস ও ইন্টারফেস', 'Excel Fundamentals & Workbook Interface', '1JDxuSRZ1EaatuyJXT4kH3gEbFSvsz0Oa',
             "• Workbook, Worksheet, Row, Column, Cell Address (যেমন A1, C5), Name Box ও Formula Bar বুঝতে পারবে।",
             "MS Excel ইন্টারফেস, Workbook vs Worksheet, Rows (1,048,576), Columns (16,384 / XFD), Cell Range (A1:D10), Sheet Add/Rename/Color।",
             "কাজ-ক: নতুন Workbook তৈরি করে ৩টি Sheet-এর নাম পরিবর্তন (Jan, Feb, Mar) ও ট্যাব কালার দেওয়া।\nকাজ-খ: Name Box ব্যবহার করে নির্দিষ্ট সেলে যাওয়া।",
             "১. Workbook ও Worksheet-এর পার্থক্য কী?\n২. Cell Address কী দিয়ে গঠিত হয়?\n৩. MS Excel ফাইলের এক্সটেনশন কী (.xlsx)?",
             "☐ সেল অ্যাড্রেস ও রেঞ্জ শনাক্ত করতে পারে\n☐ শিট রিনেম ও ম্যানেজ করতে পারে"],

            [23, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'ডাটা এন্ট্রি ও অটোফিল', 'Data Entry, AutoFill & Flash Fill', '1lhcpELl26ZiW89JPzx3uKjqzRmCBehf1',
             "• Text, Number, Date সঠিকভাবে এন্ট্রি, AutoFill (সিরিয়াল নম্বর, মাস, দিন) ও Flash Fill (Ctrl+E) ব্যবহার করতে পারবে।",
             "Excel-এ ডেটার ধরন (Text Left-aligned, Number Right-aligned), Fill Handle, Custom List, Flash Fill ও Find/Select।",
             "কাজ-ক: ১–৫০ সিরিয়াল নম্বর, জানুয়ারি–ডিসেম্বর ও তারিখ AutoFill দিয়ে দ্রুত পূরণ করা।\nকাজ-খ: First Name ও Last Name থেকে Flash Fill (Ctrl+E) দিয়ে Full Name তৈরি।",
             "১. ডিফল্টভাবে এক্সেলে Text ও Number সেলের কোন দিকে অ্যালাইন হয়?\n২. Flash Fill-এর শর্টকাট কী কী?\n৩. ### এরর দেখালে কী বুঝতে হবে?",
             "☐ AutoFill ব্যবহার করতে পারে\n☐ Flash Fill দিয়ে ডেটা সাজাতে পারে"],

            [24, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'সেল ফরম্যাটিং ও নাম্বার ফরম্যাট', 'Cell & Number Formatting', '1hsgodM85iz6y3r3nJJxpSiWmh2kduJ6l',
             "• Number Format (Currency ৳, Percentage %, Date), Merge & Center, Wrap Text ও Borders প্রয়োগ করতে পারবে।",
             "Number Group (General, Number, Currency, Accounting, Date, Percentage), Alignment (Wrap Text, Merge & Center, Orientation), Row Height/Column Width AutoFit।",
             "কাজ-ক: একটি স্যালারি/সেলস টেবিলে হেডার Merge & Center, Wrap Text, ৳ কারেন্সি ও বর্ডার সেট করা।",
             "১. Wrap Text ও Merge & Center-এর কাজ কী?\n২. কলামের প্রস্থ অটোমেটিক ফিট করার উপায় কী?",
             "☐ কারেন্সি/পার্সেন্টেজ ফরম্যাট দিতে পারে\n☐ Wrap Text ও বর্ডার ব্যবহার করতে পারে"],

            [25, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'বেসিক ফর্মুলা ও অপারেটর', 'Basic Formulas & Arithmetic Operators', '1GweJXWGl4Y_vtdH-HP220Ofgrv9Ml8DO',
             "• '=' চিহ্ন দিয়ে গাণিতিক ফর্মুলা (+, -, *, /, ^) ও BODMAS নিয়মে হিসাব করতে পারবে।",
             "Formula vs Value, Arithmetic Operators (+, -, *, /, %), Comparison Operators (=, >, <, >=, <=, <>), Operator Precedence (BODMAS)।",
             "কাজ-ক: পণ্যের দাম ও পরিমাণ থেকে Total Price (=B2*C2), 5% Discount ও Net Payable হিসাবের শিট তৈরি।",
             "১. এক্সেলে প্রতিটি ফর্মুলা কী দিয়ে শুরু হয়?\n২. '5+3*2'-এর ফলাফল এক্সেলে কত হবে ও কেন?",
             "☐ নিজে গাণিতিক ফর্মুলা লিখতে পারে\n☐ BODMAS নিয়ম অনুসরণ করে"],

            [26, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'বেসিক ফাংশন (SUM, AVERAGE, COUNT, MIN, MAX)', 'Basic Functions (SUM, AVERAGE, MIN, MAX, COUNT)', '15eTo_UAammFD_YwLBOykEOsd4z1OF7qe',
             "• SUM, AVERAGE, MAX, MIN, COUNT ও COUNTA ফাংশন ব্যবহার করে ডেটা সারসংক্ষেপ করতে পারবে।",
             "Function Syntax, AutoSum (Alt+=), SUM, AVERAGE, MAX, MIN, COUNT (শুধু সংখ্যা) vs COUNTA (খালি নয় এমন সব সেল)।",
             "কাজ-ক: ২০ জন শিক্ষার্থীর মার্কশিটে মোট নম্বর (SUM), গড় (AVERAGE), সর্বোচ্চ (MAX), সর্বনিম্ন (MIN) ও উপস্থিত সংখ্যা (COUNT) বের করা।",
             "১. COUNT ও COUNTA-এর মধ্যে পার্থক্য কী?\n২. AutoSum-এর শর্টকাট কী কী (Alt + =)?",
             "☐ SUM, AVERAGE, MIN, MAX ব্যবহার করতে পারে\n☐ COUNT/COUNTA পার্থক্য জানে"],

            [27, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'অ্যাডভান্সড ফাংশন (IF, SUMIF, COUNTIF, VLOOKUP)', 'Logical & Lookup Functions (IF, SUMIF, COUNTIF, VLOOKUP)', '1PN-BsRQkwfQuikWc0eg-jyrqJrpeOx1V',
             "• IF (Pass/Fail, Grade), COUNTIF, SUMIF এবং VLOOKUP ফাংশন ব্যবহার করতে পারবে।",
             "Logical Function: IF(condition, true, false), Nested IF; Conditional Aggregate: COUNTIF, SUMIF; Lookup: VLOOKUP(lookup_value, table_array, col_index, FALSE)।",
             "কাজ-ক: মার্কশিটে IF ফাংশন দিয়ে Pass/Fail ও গ্রেড নির্ণয় এবং COUNTIF দিয়ে মোট Pass/Fail গণনা।\nকাজ-খ: Employee ID দিয়ে VLOOKUP-এ নাম ও বেতন খুঁজে বের করা।",
             "১. VLOOKUP-এর ৪র্থ আর্গুমেন্ট FALSE (0) দিলে কী হয়?\n২. COUNTIF ও SUMIF-এর ব্যবহার কী?",
             "☐ IF ফাংশনে শর্ত লিখতে পারে\n☐ COUNTIF/SUMIF ও VLOOKUP ব্যবহার করতে পারে"],

            [28, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'সেল রেফারেন্স (Relative, Absolute & Mixed)', 'Cell References (Relative, Absolute, Mixed)', '1OSHkTKIcLGCy7_k5LccFTx6UtNM81_Jj',
             "• Relative (A1), Absolute (\$A\$1) ও Mixed (\$A1 / A\$1) রেফারেন্স এবং F4 কী ব্যবহার করতে পারবে।",
             "কপি করলে Relative রেফারেন্স কীভাবে বদলায়, '$' চিহ্ন দিয়ে Row/Column লক করা (F4 Key), Cross-sheet reference (Sheet2!A1)।",
             "কাজ-ক: একটি নির্দিষ্ট Tax/Commission হার (\$B\$1) ব্যবহার করে ১০টি পণ্যের ওপর ট্যাক্স হিসাব করে নিচে Drag করা।",
             "১. Absolute Reference তৈরি করতে কোন চিহ্ন ও কোন ফাংশন কী ব্যবহৃত হয়?\n২. \$A\$1 এবং A\$1-এর পার্থক্য কী?",
             "☐ F4 দিয়ে Absolute Reference করতে পারে\n☐ ক্রস-শিট রেফারেন্স ব্যবহার করতে পারে"],

            [29, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'সোর্ট, ফিল্টার ও ডাটা ভ্যালিডেশন', 'Sort, Filter & Data Validation', '1ojTWeMhSh2gvLu3MrwxtcHqAe_kejeGv',
             "• ডেটা Sort (A-Z, Largest-Smallest), AutoFilter এবং Data Validation (Dropdown List, Number Range) সেট করতে পারবে।",
             "Single & Multi-level Sort, Filter (Text/Number Filters), Remove Duplicates এবং Data Validation (List Dropdown, Input Message, Error Alert)।",
             "কাজ-ক: সেলস ডেটা ডিপার্টমেন্ট অনুযায়ী Sort ও Filter করা।\nকাজ-খ: কোর্সের নাম নির্বাচনের জন্য Data Validation Dropdown List তৈরি।",
             "১. Data Validation Dropdown তৈরি করার সুবিধা কী?\n২. Sort ও Filter-এর মধ্যে পার্থক্য কী?",
             "☐ মাল্টি-লেভেল সোর্ট ও ফিল্টার করতে পারে\n☐ Dropdown List ভ্যালিডেশন তৈরি করতে পারে"],

            [30, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'কন্ডিশনাল ফরম্যাটিং', 'Conditional Formatting', '1kV4Xf-86ivE40CpQWyx9caVw2o15G_n1',
             "• শর্ত অনুযায়ী সেল হাইলাইট (Highlight Cells Rules), Top/Bottom Rules, Data Bars ও Color Scales ব্যবহার করতে পারবে।",
             "Highlight Cells Rules (Greater Than, Less Than, Text That Contains, Duplicate Values), Data Bars, Icon Sets ও Clear Rules।",
             "কাজ-ক: মার্কশিটে ৩৩-এর কম নম্বর লাল রঙে এবং ৮০+ নম্বর সবুজ রঙে অটো হাইলাইট করা এবং ডুপ্লিকেট ID শনাক্ত করা।",
             "১. Conditional Formatting কেন ব্যবহার করা হয়?\n২. টেবিল থেকে Duplicate মান কীভাবে দ্রুত চিহ্নিত করবেন?",
             "☐ শর্তসাপেক্ষ কালার হাইলাইট করতে পারে\n☐ Data Bars ও Duplicate শনাক্ত করতে পারে"],

            [31, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'ডাটা ম্যানিপুলেশন ও প্র্যাকটিক্যাল', 'Data Manipulation (Text to Columns, PivotTable)', '1f4BDASp-eJcO6mbDddhhXy-tE0coDw6v',
             "• Text to Columns, Remove Duplicates, Freeze Panes এবং বেসিক PivotTable দিয়ে ডেটা বিশ্লেষণ করতে পারবে।",
             "Freeze Panes (Top Row/First Column), Text to Columns (Delimited), Remove Duplicates ও PivotTable (Rows, Columns, Values)।",
             "কাজ-ক: বড় টেবিলে Freeze Top Row চালু করা এবং কমা-সেপারেটেড টেক্সটকে কলামে ভাগ করা।\nকাজ-খ: সেলস ডেটা থেকে ক্যাটাগরি-ভিত্তিক মোট বিক্রয়ের PivotTable তৈরি।",
             "১. Freeze Panes কী কাজে লাগে?\n২. PivotTable ব্যবহারের প্রধান সুবিধা কী?",
             "☐ Freeze Panes ও Text to Columns ব্যবহার করতে পারে\n☐ বেসিক PivotTable তৈরি করতে পারে"],

            [32, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'চার্ট ও ভিজুয়ালাইজেশন', 'Charts & Data Visualization', '10UcupQF5tCPcy0HJdP7nBQiB727VZrHl',
             "• ডেটা থেকে Column, Bar, Line ও Pie Chart তৈরি, কাস্টমাইজ ও লেবেল যোগ করতে পারবে।",
             "চার্টের ধরন ও সঠিক ব্যবহার (Column/Bar তুলনা, Line ট্রেন্ড, Pie শতাংশ), Chart Title, Data Labels, Legend ও Chart Styles।",
             "কাজ-ক: মাসিক আয়-ব্যয়ের ডেটা থেকে Column Chart ও ব্যয়ের খাতের শতাংশ দেখাতে Pie Chart তৈরি করে Data Labels যোগ করা।",
             "১. সময়ের সাথে পরিবর্তন (Trend) দেখাতে কোন চার্ট সেরা?\n২. শতকরা অংশ (Percentage share) দেখাতে কোন চার্ট ব্যবহৃত হয়?",
             "☐ সঠিক চার্ট নির্বাচন ও তৈরি করতে পারে\n☐ টাইটেল ও ডেটা লেবেল যোগ করতে পারে"],

            [33, 'মডিউল ৪ — স্প্রেডশিট অ্যানালাইসিস (MS Excel)', 'Module 4 — Spreadsheet Analysis (MS Excel)', 'এক্সেল প্রিন্টিং ও শিট প্রোটেকশন', 'Excel Page Setup, Printing & Protection', '1ABotcmuWpuycPgKUfekN5m5LBYVA7atd',
             "• বড় Excel শিট ১ পেজে ফিট করা (Fit Sheet on One Page), Print Area, Print Titles এবং Protect Sheet সেট করতে পারবে।",
             "Page Layout > Print Area, Print Titles (Rows to repeat at top), Scaling (Fit to 1 page wide), Gridlines Print, Protect Sheet & Lock/Unlock Cells।",
             "কাজ-ক: ৩৫ সারির শিটকে Landscape-এ ১ পেজ প্রশস্তে ফিট করে PDF এক্সপোর্ট করা।\nকাজ-খ: ফর্মুলার কলাম লক করে Protect Sheet চালু করা।",
             "১. বড় এক্সেল শিট প্রিন্টের সময় কাটা পড়লে কীভাবে ১ পেজে ফিট করবেন?\n২. Print Titles-এর কাজ কী?",
             "☐ Fit to Page ও Print Titles সেট করতে পারে\n☐ শিট পাসওয়ার্ড দিয়ে লক করতে পারে"],

            [34, 'মডিউল ৫ — প্রেজেন্টেশন (MS PowerPoint)', 'Module 5 — Presentation (MS PowerPoint)', 'পাওয়ারপয়েন্ট ফান্ডামেন্টালস', 'PowerPoint Fundamentals & Slide Layouts', '1trQOLXII7NsdlCLglw-Zor0hX4zBLp-I',
             "• স্লাইড তৈরি, Slide Layout (Title, Title and Content, Two Content) পরিবর্তন ও Views (Normal, Slide Sorter, Slide Show) ব্যবহার করতে পারবে।",
             "MS PowerPoint ইন্টারফেস, Slide vs Presentation (.pptx), New Slide (Ctrl+M), Duplicate Slide (Ctrl+D), Slide Layouts ও Views।",
             "কাজ-ক: ৫ স্লাইডের একটি প্রেজেন্টেশন তৈরি করে বিভিন্ন Layout প্রয়োগ ও Slide Sorter দিয়ে ক্রম সাজানো।",
             "১. নতুন স্লাইড যোগ করার শর্টকাট কী কী (Ctrl+M)?\n২. Slide Sorter View-এর কাজ কী?",
             "☐ স্লাইড যোগ ও লেআউট পরিবর্তন করতে পারে\n☐ ভিউ পরিবর্তন করতে পারে"],

            [35, 'মডিউল ৫ — প্রেজেন্টেশন (MS PowerPoint)', 'Module 5 — Presentation (MS PowerPoint)', 'টেক্সট, ইমেজ, শেপস ও চার্ট', 'Text, Images, Shapes, Audio & Video', '1lCVkJOJe_9xSO7B5jSFzT7wgjdI5RJwu',
             "• স্লাইডে সংক্ষিপ্ত বুলেট টেক্সট (6x6 Rule), Picture, Shapes, Icons, SmartArt, Table ও Video/Audio যুক্ত করতে পারবে।",
             "প্রেজেন্টেশন টেক্সট নীতি (6x6 rule), Picture Formatting, Remove Background, SmartArt, Insert Audio/Video ও Playback অপশন।",
             "কাজ-ক: একটি কোর্স পরিচিতি প্রেজেন্টেশনে ছবি, SmartArt ও একটি ইনফোগ্রাফিক স্লাইড তৈরি।",
             "১. স্লাইডে 6x6 Rule বলতে কী বোঝায়?\n২. প্রেজেন্টেশনে অতিরিক্ত লেখা কেন এড়িয়ে চলা উচিত?",
             "☐ পরিচ্ছন্ন বুলেট ও ভিজুয়াল স্লাইড তৈরি করতে পারে\n☐ মিডিয়া ইনসার্ট করতে পারে"],

            [36, 'মডিউল ৫ — প্রেজেন্টেশন (MS PowerPoint)', 'Module 5 — Presentation (MS PowerPoint)', 'ডিজাইন, থিম ও ব্যাকগ্রাউন্ড', 'Themes, Variants & Slide Background', '1-klEGWsIjnIpdFYB3mnGiOmeAzlCS6j7',
             "• Design Themes, Color Variants, Slide Size (16:9 Widescreen vs 4:3) ও Custom Background (Gradient/Picture) সেট করতে পারবে।",
             "Design Tab, Built-in Themes, Variants, Slide Size (16:9), Format Background (Solid, Gradient, Picture/Texture Fill, Transparency) এবং Contrast নীতি।",
             "কাজ-ক: ব্র্যান্ড কালার অনুযায়ী Gradient Background ও উচ্চ-কনট্রাস্ট টেক্সট দিয়ে ৩টি স্লাইড ডিজাইন করা।",
             "১. আধুনিক প্রজেক্টর ও স্ক্রিনের জন্য কোন Slide Size স্ট্যান্ডার্ড (16:9)?\n২. ব্যাকগ্রাউন্ড ও টেক্সটের মধ্যে Contrast কেন জরুরি?",
             "☐ থিম ও ব্যাকগ্রাউন্ড কাস্টমাইজ করতে পারে\n☐ ভালো কালার কনট্রাস্ট বজায় রাখে"],

            [37, 'মডিউল ৫ — প্রেজেন্টেশন (MS PowerPoint)', 'Module 5 — Presentation (MS PowerPoint)', 'স্লাইড মাস্টার (Slide Master)', 'Slide Master & Custom Templates', '1S8VliHRtCH5VWFDmb2hq9NtOhDrZHy7q',
             "• Slide Master ব্যবহার করে সব স্লাইডে একসাথে লোগো, ফন্ট, ফুটার ও কাস্টম লেআউট সেট করতে পারবে।",
             "Slide Master কী (View > Slide Master), Parent Master Slide vs Child Layout, সব স্লাইডে লোগো/ফুটার প্রয়োগ ও Close Master View।",
             "কাজ-ক: Slide Master-এ গিয়ে প্রতিষ্ঠানের লোগো ও ফুটার যুক্ত করে দেখা যে সব স্লাইডে স্বয়ংক্রিয়ভাবে চলে এসেছে।",
             "১. Slide Master ব্যবহারের প্রধান সুবিধা কী?\n২. Parent Master-এ পরিবর্তন করলে কী হয়?",
             "☐ Slide Master ওপেন ও এডিট করতে পারে\n☐ সব স্লাইডে একসাথে ব্র্যান্ডিং দিতে পারে"],

            [38, 'মডিউল ৫ — প্রেজেন্টেশন (MS PowerPoint)', 'Module 5 — Presentation (MS PowerPoint)', 'অ্যানিমেশন ও ট্রানজিশন', 'Animations & Slide Transitions', '10jY1ngOMaBMn1lGGiZn3zKitgsXlrMSX',
             "• স্লাইডে Transition ও অবজেক্টে Entrance/Emphasis/Exit Animation, Timing ও Animation Pane ব্যবহার করতে পারবে।",
             "Transition (স্লাইডের পরিবর্তন) vs Animation (স্লাইডের ভেতরের অবজেক্টের নড়াচড়া), Entrance/Emphasis/Exit, Start (On Click/With Previous/After Previous), Duration ও Morph।",
             "কাজ-ক: প্রতিটি স্লাইডে সামঞ্জস্যপূর্ণ Transition এবং বুলেট পয়েন্টে একে একে Entrance Animation + Timing সেট করা।",
             "১. Transition ও Animation-এর মধ্যে পার্থক্য কী?\n২. 'With Previous' ও 'After Previous'-এর কাজ কী?",
             "☐ মার্জিত Transition ও Animation দিতে পারে\n☐ Animation Pane দিয়ে সিকোয়েন্স সাজাতে পারে"],

            [39, 'মডিউল ৫ — প্রেজেন্টেশন (MS PowerPoint)', 'Module 5 — Presentation (MS PowerPoint)', 'প্রেজেন্টেশন ডেলিভারি ও এক্সপোর্ট', 'Slide Show Delivery, Presenter View & Export', '1aW0X8R-BQezn6w70nQceRUOVoQiguqLN',
             "• F5 / Shift+F5 দিয়ে Slide Show চালানো, Presenter View, Laser Pointer, Handouts প্রিন্ট ও Video/PDF হিসেবে এক্সপোর্ট করতে পারবে।",
             "Slide Show শর্টকাট (F5 শুরু থেকে, Shift+F5 বর্তমান স্লাইড, B কালো স্ক্রিন, Esc), Presenter View, Speaker Notes, Export as PDF/MP4।",
             "কাজ-ক: Speaker Notes লিখে ৫ মিনিটের একটি মিনি-প্রেজেন্টেশন ডেলিভারি দেওয়া এবং PDF Handout (3 slides per page) এক্সপোর্ট করা।",
             "১. প্রথম স্লাইড ও বর্তমান স্লাইড থেকে Slide Show চালানোর শর্টকাট কী কী?\n২. Speaker Notes কোথায় দেখা যায়?",
             "☐ ফ্লুয়েন্টভাবে Slide Show নিয়ন্ত্রণ করতে পারে\n☐ PDF/Video এক্সপোর্ট করতে পারে"],

            [40, 'মডিউল ৬ — ডিজিটাল টুলস, স্ক্যানিং ও ক্লাউড', 'Module 6 — Digital Tools, Scanning & Cloud', 'স্ক্যানিং, ফাইল কনভার্সন ও পিডিএফ টুলস', 'Scanning, File Conversion & PDF Management', '1RJQwepXSGcoxaJ0dTTVY1q14l06bJbqK',
             "• স্ক্যানার দিয়ে ডকুমেন্ট স্ক্যান (DPI/Format), Word-PDF কনভার্সন ও PDF Merge/Split/Compress করতে পারবে।",
             "Document Scanning (300 DPI ডকুমেন্ট vs 600 DPI ছবি), PDF vs Image (JPG/PNG), Word↔PDF কনভার্সন, PDF Merge/Split/Compress।",
             "কাজ-ক: একাধিক ছবি/ডকুমেন্ট একত্রিত করে ১টি PDF বানানো এবং বড় PDF ফাইল Compress করা।",
             "১. ডকুমেন্ট স্ক্যানের জন্য সাধারণত কত DPI উপযুক্ত?\n২. PDF Merge ও Split বলতে কী বোঝায়?",
             "☐ ফাইল কনভার্ট ও PDF Merge/Split করতে পারে"],

            [41, 'মডিউল ৬ — ডিজিটাল টুলস, স্ক্যানিং ও ক্লাউড', 'Module 6 — Digital Tools, Scanning & Cloud', 'কমপ্রেশন, এক্সট্রাকশন ও ক্লাউড স্টোরেজ', 'File Compression & Cloud Storage (Google Drive)', '1D3bAuK8uOAPDMMEXsx--9iqURaZL2wnn',
             "• ফাইল ZIP/RAR দিয়ে Compress ও Extract করতে পারবে এবং Google Drive-এ আপলোড ও লিংক শেয়ারিং (Viewer/Editor) করতে পারবে।",
             "File Compression (.zip/.rar) সুবিধা, Extract Here/To Folder, Cloud Storage (Google Drive/OneDrive), Folder Share Permissions (Restricted vs Anyone with link)।",
             "কাজ-ক: একাধিক ফাইল মিলিয়ে একটি .zip আর্কাইভ তৈরি ও Extract করা।\nকাজ-খ: Google Drive-এ ফোল্ডার আপলোড করে 'Viewer' শেয়ার লিংক তৈরি।",
             "১. ফাইল ZIP করলে কী দুটি প্রধান সুবিধা পাওয়া যায়?\n২. Google Drive-এ Viewer ও Editor পারমিশনের পার্থক্য কী?",
             "☐ ZIP Compress ও Extract করতে পারে\n☐ Google Drive-এ আপলোড ও পারমিশন সেট করতে পারে"],

            [42, 'মডিউল ৬ — ডিজিটাল টুলস, স্ক্যানিং ও ক্লাউড', 'Module 6 — Digital Tools, Scanning & Cloud', 'ভার্চুয়াল প্ল্যাটফর্ম, অনলাইন ফর্ম ও রিমোট টুলস', 'Virtual Meetings, Google Forms & Remote Tools', '1aX3mdsio-seyHSeZWY4HE74l6s9rwVtq',
             "• Google Meet/Zoom মিটিং জয়েন/হোস্ট, Screen Share, Google Forms তৈরি ও AnyDesk/TeamViewer রিমোট সাপোর্ট বুঝতে পারবে।",
             "Video Conferencing (Meet/Zoom: Mic/Camera, Screen Share, Chat), Google Forms (Short Answer, MCQ, Response Sheet) ও Remote Desktop Tools।",
             "কাজ-ক: ৫টি প্রশ্নের একটি Google Form রেজিস্ট্রেশন ফর্ম তৈরি করে রেসপন্স লিংক শেয়ার করা।\nকাজ-খ: মিটিংয়ে Screen Share ও Mute/Unmute অনুশীলন।",
             "১. Google Forms-এর ডেটা স্বয়ংক্রিয়ভাবে কোথায় সংরক্ষণ করা যায়?\n২. রিমোট ডেস্কটপ টুল (AnyDesk) ব্যবহারের সময় নিরাপত্তার জন্য কী লক্ষ্য রাখতে হয়?",
             "☐ Google Form তৈরি ও শেয়ার করতে পারে\n☐ ভার্চুয়াল মিটিং ও স্ক্রিন শেয়ার করতে পারে"],

            [43, 'মডিউল ৭ — ওয়ার্কপ্লেস কমিউনিকেশন ও OSH', 'Module 7 — Workplace Communication & OSH', 'বেসিক ওয়ার্কপ্লেস কমিউনিকেশন', 'Basic Workplace Communication', '1SioBvn2O5zNFTfNGmZztuk09aC20v9xU',
             "• কর্মক্ষেত্রে Verbal, Non-verbal ও Written যোগাযোগ, Active Listening ও টিমওয়ার্ক বুঝতে পারবে।",
             "যোগাযোগের মাধ্যম (Verbal, Non-verbal, Written, Visual), Active Listening, টিমে ভূমিকা ও রিপোর্টিং লাইন, তথ্য স্পষ্টভাবে উপস্থাপন।",
             "কাজ-ক: জোড়ায় জোড়ায় (Role-play) ক্লায়েন্ট বা সুপারভাইজারের কাছ থেকে কাজের নির্দেশনা শুনে সংক্ষিপ্ত নোট তৈরি।",
             "১. Active Listening বলতে কী বোঝায়?\n২. কর্মক্ষেত্রে Non-verbal যোগাযোগের দুটি উদাহরণ দিন।",
             "☐ স্পষ্টভাবে কথা শুনতে ও নোট নিতে পারে\n☐ টিমের সাথে সমন্বয় করতে পারে"],

            [44, 'মডিউল ৭ — ওয়ার্কপ্লেস কমিউনিকেশন ও OSH', 'Module 7 — Workplace Communication & OSH', 'প্রফেশনাল কমিউনিকেশন ও এটিকেট', 'Professional Communication & Workplace Etiquette', '1gam0tV2vesKTS6EGSuk7nPPra-Kl_-Tz',
             "• প্রফেশনাল ড্রেস কোড, সময়ানুবর্তিতা, ফোন/মিটিং এটিকেট ও ক্লায়েন্ট হ্যান্ডলিং অনুশীলন করতে পারবে।",
             "Workplace Etiquette, Punctuality, Greeting, Telephone & Meeting Etiquette, Respectful Feedback ও Conflict Resolution।",
             "কাজ-ক: একটি ফর্মাল অফিসিয়াল মেসেজ/মেমো লেখা এবং ফোন কল রিসিভিং রোল-প্লে অনুশীলন।",
             "১. কর্মক্ষেত্রে সময়ানুবর্তিতা (Punctuality) কেন গুরুত্বপূর্ণ?\n২. অফিসিয়াল ফোন কল ধরার সঠিক এটিকেট কী?",
             "☐ পেশাদার আচরণ ও এটিকেট প্রদর্শন করতে পারে"],

            [45, 'মডিউল ৭ — ওয়ার্কপ্লেস কমিউনিকেশন ও OSH', 'Module 7 — Workplace Communication & OSH', 'ওয়ার্কপ্লেস সেফটি ও OSH', 'Workplace Safety & Occupational Safety and Health (OSH)', '1AA4WSNZZwLkwhGL5qcfgyvThaF00LFrK',
             "• কম্পিউটার ল্যাবে Hazard (বৈদ্যুতিক, ট্রিপিং, অগ্নি) শনাক্ত, জরুরি বহির্গমন ও 5S হাউসকিপিং অনুসরণ করতে পারবে।",
             "OSH পরিচিতি, Hazard vs Risk, Electrical Safety (ভেজা হাতে সুইচ নয়, ওভারলোড এড়ানো), Fire Extinguisher (PASS), First Aid ও Emergency Exit।",
             "কাজ-ক: ল্যাবের বৈদ্যুতিক তার, প্লাগ, আর্থিং ও অগ্নিনির্বাপক যন্ত্রের অবস্থান পরিদর্শন করে সেফটি চেকলিস্ট পূরণ।",
             "১. Hazard ও Risk-এর মধ্যে পার্থক্য কী?\n২. অগ্নিনির্বাপক যন্ত্র ব্যবহারের PASS নিয়ম কী?",
             "☐ ল্যাবের সম্ভাব্য ঝুঁকি শনাক্ত করতে পারে\n☐ জরুরি নিরাপত্তা নিয়ম জানে"],

            [46, 'মডিউল ৭ — ওয়ার্কপ্লেস কমিউনিকেশন ও OSH', 'Module 7 — Workplace Communication & OSH', 'এরগোনমিক্স ও নিরাপদ কাজ', 'Computer Ergonomics & Healthy Workspace', '1CslUhsoB3oShFbcWftbqnw9ELIFnQmKU',
             "• দীর্ঘসময় কম্পিউটারে কাজের সময় চোখের যত্ন (20-20-20 Rule), সঠিক চেয়ার-টেবিল-মনিটর উচ্চতা সেট করতে পারবে।",
             "Ergonomics নীতি: মনিটর চোখের সমান্তরাল ও ১ হাত দূরে, পিঠ সোজা, পা মাটিতে সমতল, কব্জি নিউট্রাল, 20-20-20 Rule ও স্ট্রেচিং।",
             "কাজ-ক: ল্যাবের নিজের ওয়ার্কস্টেশনের চেয়ার ও মনিটর এরগোনমিক নিয়ম অনুযায়ী অ্যাডজাস্ট করে দেখানো।",
             "১. 20-20-20 Rule কী ও কেন অনুসরণ করা হয়?\n২. ভুল ভঙ্গিতে দীর্ঘক্ষণ টাইপ করলে কী স্বাস্থ্য সমস্যা হতে পারে?",
             "☐ সঠিক এরগোনমিক পজিশনে বসতে পারে\n☐ 20-20-20 নিয়ম জানে"],

            [47, 'মডিউল ৮ — আইসিটি এথিক্স, ইন্টারনেট ও ইমেইল', 'Module 8 — ICT Ethics, Internet & Email', 'আইসিটি এথিক্স ও ডাটা সিকিউরিটি', 'ICT Ethics, Privacy & Data Security', '1zcngQh-b7D85b03hTAFgAVqXDW6xnTGh',
             "• শক্তিশালী পাসওয়ার্ড, 2FA, Phishing শনাক্তকরণ, অ্যান্টিভাইরাস ও ডেটা ব্যাকআপের গুরুত্ব বুঝতে পারবে।",
             "Cybersecurity মৌলিক বিষয়: Strong Password, 2FA, Phishing/Scam লিংক চেনা, Malware/Ransomware, Data Privacy ও 3-2-1 Backup।",
             "কাজ-ক: পাসওয়ার্ড শক্তি যাচাই করা, একটি নমুনা Phishing ইমেইল চেনা ও গুরুত্বপূর্ণ ফাইলের ব্যাকআপ নেওয়া।",
             "১. শক্তিশালী পাসওয়ার্ডের বৈশিষ্ট্য কী কী?\n২. Phishing বলতে কী বোঝায়?\n৩. 2FA (Two-Factor Authentication) কেন জরুরি?",
             "☐ নিরাপদ পাসওয়ার্ড ও 2FA নীতি জানে\n☐ ফিশিং ও ম্যালওয়্যার ঝুঁকি চিনতে পারে"],

            [48, 'মডিউল ৮ — আইসিটি এথিক্স, ইন্টারনেট ও ইমেইল', 'Module 8 — ICT Ethics, Internet & Email', 'কপিরাইট ও ডিজিটাল দায়িত্বশীলতা', 'Copyright, Plagiarism & Digital Citizenship', '13t0V8f6DKjfXTRhUOlonoVaUo_TbTqqQ',
             "• Copyright, Plagiarism, Software Piracy vs Open Source ও অনলাইন দায়িত্বশীলতা (Netiquette) মেনে চলতে পারবে।",
             "Intellectual Property, Copyright, Creative Commons (CC) লাইসেন্স, Plagiarism এড়ানো, Licensed vs Pirated সফটওয়্যার ও সাইবার বুলিং প্রতিরোধ।",
             "কাজ-ক: Creative Commons লাইসেন্সযুক্ত ফ্রি ইমেজ খুঁজে ডাউনলোড ও সঠিকভাবে Source/Credit উল্লেখ করা।",
             "১. Copyright ও Plagiarism-এর পার্থক্য কী?\n২. পাইরেটেড সফটওয়্যার ব্যবহারের ঝুঁকি কী?",
             "☐ কপিরাইট ও লাইসেন্সের পার্থক্য জানে\n☐ ফ্রি/CC রিসোর্স সঠিকভাবে ব্যবহার করে"],

            [49, 'মডিউল ৮ — আইসিটি এথিক্স, ইন্টারনেট ও ইমেইল', 'Module 8 — ICT Ethics, Internet & Email', 'ইন্টারনেট ও ওয়েব ব্রাউজিং', 'Internet, Search Techniques & Web Browsing', '1orWfyRNxhQ_TY_VdoFVFCbiikP01_znP',
             "• ব্রাউজার (Chrome/Edge), HTTPS নিরাপত্তা, Bookmark, Incognito Mode ও অ্যাডভান্সড Google Search অপারেটর ব্যবহার করতে পারবে।",
             "URL, Domain, HTTP vs HTTPS (Padlock), Browser Tabs, Bookmarks, History/Cache, Incognito Mode ও Google Search (\"exact\", site:, filetype:pdf)।",
             "কাজ-ক: Google-এ `filetype:pdf` ও quotes ব্যবহার করে নির্দিষ্ট তথ্য খোঁজা, গুরুত্বপূর্ণ সাইট Bookmark ও PDF ডাউনলোড।",
             "১. HTTP ও HTTPS-এর মধ্যে পার্থক্য কী?\n২. Incognito/Private Mode-এ ব্রাউজ করলে কী হয়?",
             "☐ নিরাপদ ওয়েবসাইট (HTTPS) চিনতে পারে\n☐ কার্যকর সার্চ ও বুকমার্ক করতে পারে"],

            [50, 'মডিউল ৮ — আইসিটি এথিক্স, ইন্টারনেট ও ইমেইল', 'Module 8 — ICT Ethics, Internet & Email', 'ইমেইল ও অনলাইন কমিউনিকেশন', 'Professional Email & Online Communication', '1ogsvkxxHjU6gSK_5N7-Je5JH3YTsTwmd',
             "• প্রফেশনাল ইমেইল (Subject, Greeting, Body, Signature), To/CC/BCC ও ফাইল Attachment সঠিকভাবে পাঠাতে পারবে।",
             "Email কাঠামো, To vs CC vs BCC, Clear Subject Line, Formal Salutation & Sign-off, Attachment (25MB সীমা / Drive লিংক) ও Spam ফোল্ডার।",
             "কাজ-ক: প্রফেশনাল Subject, বডি, সিগনেচার, CC ও PDF অ্যাট্যাচমেন্টসহ একটি চাকরির আবেদন বা রিপোর্ট ইমেইল ড্রাফট ও পাঠানো।",
             "১. ইমেইলে CC ও BCC-এর মধ্যে পার্থক্য কী?\n২. ইমেইলের Subject Line কেমন হওয়া উচিত?",
             "☐ To/CC/BCC সঠিকভাবে ব্যবহার করতে পারে\n☐ ফরমাল ইমেইল ও অ্যাট্যাচমেন্ট পাঠাতে পারে"],

            [51, 'মডিউল ৯ — রিভিশন, ট্রাবলশুটিং ও ফাইনাল প্রজেক্ট', 'Module 9 — Troubleshooting & Final Assessment', 'কম্পিউটার ট্রাবলশুটিং ও রক্ষণাবেক্ষণ', 'Basic Troubleshooting & System Maintenance', null,
             "• সাধারণ হার্ডওয়্যার/সফটওয়্যার সমস্যা (Slow PC, Frozen App, Printer Jam, No Internet) শনাক্ত ও প্রাথমিক সমাধান করতে পারবে।",
             "Task Manager (Ctrl+Shift+Esc) দিয়ে হ্যাং প্রোগ্রাম বন্ধ, Disk Cleanup, Startup Apps নিয়ন্ত্রণ, Printer Queue ক্লিয়ার, কেবল/নেটওয়ার্ক চেক।",
             "কাজ-ক: Task Manager ওপেন করে CPU/RAM ব্যবহার দেখা ও অপ্রয়োজনীয় Startup প্রোগ্রাম নিষ্ক্রিয় করা।\nকাজ-খ: প্রিন্টারের আটকে থাকা Print Job ক্লিয়ার অনুশীলন।",
             "১. কোনো প্রোগ্রাম হ্যাং (Not Responding) হলে কীভাবে বন্ধ করবেন?\n২. কম্পিউটার ধীরগতির হলে প্রাথমিক কী কী চেক করবেন?",
             "☐ Task Manager ব্যবহার করতে পারে\n☐ সাধারণ প্রিন্টার ও সিস্টেম সমস্যা সমাধান করতে পারে"],

            [52, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'Google Docs ও ক্লাউড ডকুমেন্ট কোলাবরেশন', 'Google Docs & Cloud Document Collaboration', null,
             "• Google Drive ও Google Docs ব্যবহার করে রিয়েল-টাইম কোলাবরেশন, কমেন্ট, ভার্সন হিস্ট্রি ও শেয়ারিং পারমিশন সেট করতে পারবে।",
             "Google Drive ফোল্ডার ম্যানেজমেন্ট, Viewer/Commenter/Editor পারমিশন, Voice Typing ও DOCX/PDF কনভার্সন।",
             "কাজ-ক: Google Docs-এ একটি অফিসিয়াল মিটিং মিনিটস তৈরি করে শেয়ারেবল লিংক ও PDF ডাউনলোড করা।",
             "১. Google Docs-এ Viewer এবং Editor পারমিশনের মধ্যে পার্থক্য কী?",
             "☐ Google Docs তৈরি ও শেয়ার করতে পারে\n☐ ভার্সন হিস্ট্রি ও PDF এক্সপোর্ট করতে পারে"],

            [53, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'Google Sheets ও অনলাইন ডেটা কালেকশন (Google Forms)', 'Google Sheets & Google Forms Data Collection', null,
             "• Google Forms তৈরি করে রেসপন্স Google Sheets-এ লিংক করতে এবং বেসিক ফর্মুলা প্রয়োগ করতে পারবে।",
             "Google Forms-এর প্রশ্ন টাইপ (Short Answer, MCQ, Dropdown, File Upload) ও Google Sheets অটো-সিংক।",
             "কাজ-ক: একটি স্টুডেন্ট ফিডব্যাক/রেজিস্ট্রেশন Google Form তৈরি করে Google Sheets-এ ডেটা সংগ্রহ ও SUM/COUNTIF প্রয়োগ।",
             "১. Google Forms থেকে সংগৃহীত ডেটা সরাসরি কোথায় সংরক্ষণ করা যায়?",
             "☐ Google Form তৈরি ও Sheet-এ লিংক করতে পারে"],

            [54, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'MS Word Mail Merge (বাল্ক চিঠি ও সার্টিফিকেট প্রিন্টিং)', 'MS Word Mail Merge for Bulk Letters & Certificates', null,
             "• Excel ডেটা সোর্স ব্যবহার করে MS Word-এ Mail Merge-এর মাধ্যমে একসাথে একাধিক চিঠি, লেবেল বা সার্টিফিকেট তৈরি করতে পারবে।",
             "Mailings Tab > Start Mail Merge > Select Recipients (Excel) > Insert Merge Field > Finish & Merge।",
             "কাজ-ক: ১০ জন শিক্ষার্থীর নামের Excel তালিকা থেকে Mail Merge করে ১০টি পার্সোনালাইজড ইনভাইটেশন লেটার তৈরি।",
             "১. Mail Merge ব্যবহারের প্রধান সুবিধা কী?",
             "☐ Excel থেকে Word-এ Mail Merge সম্পন্ন করতে পারে"],

            [55, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'MS Excel অ্যাডভান্সড লজিক — Pivot Table ও Data Validation', 'MS Excel Pivot Table & Data Validation', null,
             "• বড় ডেটাসেট থেকে Pivot Table দিয়ে সামারি রিপোর্ট তৈরি ও Dropdown Data Validation সেট করতে পারবে।",
             "Insert PivotTable (Rows, Columns, Values, Filters), Data Validation Dropdown List ও Freeze Panes।",
             "কাজ-ক: একটি সেলস বা স্টুডেন্ট ফি টেবিল থেকে Pivot Table সামারি ও মাসিক চার্ট তৈরি।",
             "১. Pivot Table কেন ব্যবহার করা হয়?",
             "☐ Pivot Table ও Dropdown Validation তৈরি করতে পারে"],

            [56, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'অফিস অটোমেশনে AI টুলস (ডকুমেন্ট ড্রাফটিং ও এক্সেল ফর্মুলা)', 'AI Tools for Office Productivity & Automation', null,
             "• নৈতিকতা বজায় রেখে AI টুলস (ChatGPT/Gemini) দিয়ে ইমেইল ড্রাফট, রিপোর্ট সামারি ও Excel ফর্মুলা সহায়তা নিতে পারবে।",
             "Effective Prompt Writing, ডেটা প্রাইভেসি (গোপন তথ্য না দেওয়া) ও ফ্যাক্ট-চেকিং।",
             "কাজ-ক: AI-এর সাহায্যে একটি বিজনেস ইমেইল ও Complex IF ফর্মুলা তৈরি করে MS Word/Excel-এ যাচাই করা।",
             "১. অফিসে AI ব্যবহারের সময় কোন ধরনের গোপন তথ্য শেয়ার করা উচিত নয়?",
             "☐ প্রোডাক্টিভিটির জন্য নিরাপদভাবে AI ব্যবহার করতে পারে"],

            [57, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'ডিজিটাল সিকিউরিটি, 2FA ও ডাটা ব্যাকআপ', 'Cyber Hygiene, 2FA & Data Backup Standards', null,
             "• শক্তিশালী পাসওয়ার্ড, 2FA, ফিশিং চেনা এবং USB/Cloud-এ নিয়মিত ডেটা ব্যাকআপ নিতে পারবে।",
             "Password Hygiene, Two-Factor Authentication, Antivirus ও Cloud/External Backup।",
             "কাজ-ক: Gmail অ্যাকাউন্টে 2FA সেটআপ চেক ও প্রয়োজনীয় ডকুমেন্ট ZIP পাসওয়ার্ড/ক্লাউড ব্যাকআপ করা।",
             "১. ফিশিং ইমেইল কীভাবে চেনা যায়?",
             "☐ 2FA ও নিরাপদ ব্যাকআপ প্র্যাকটিস করতে পারে"],

            [58, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'কম্পিউটার অপারেশন ফ্রিল্যান্সিং (Data Entry, PDF Conversion, Virtual Assistant)', 'Freelancing Readiness for Computer Operators', null,
             "• Data Entry, PDF-to-Word/Excel, Web Research ও Virtual Assistant কাজের মার্কেটপ্লেস চাহিদা বুঝতে পারবে।",
             "Fiverr/Upwork সার্ভিস ক্যাটাগরি, টাইপিং স্পিড-অ্যাকুরেসি ও ক্লায়েন্ট ফাইল হ্যান্ডওভার স্ট্যান্ডার্ড।",
             "কাজ-ক: একটি ১০-পৃষ্ঠার স্যাম্পল PDF ডেটা পরিচ্ছন্নভাবে Excel-এ এন্ট্রি ও ফরম্যাট করা।",
             "১. Data Entry কাজে নির্ভুলতা (Accuracy) যাচাই করার উপায় কী?",
             "☐ নির্ভুলভাবে Data Entry ও ফাইল কনভার্সন করতে পারে"],

            [59, 'মডিউল ১০ — ক্লাউড অফিস, অটোমেশন ও ফ্রিল্যান্সিং প্রস্তুতি', 'Module 10 — Cloud Office, Automation & Freelancing', 'NSDA Level-3 মক লিখিত ও ব্যবহারিক পরীক্ষা (প্রস্তুতি)', 'NSDA Level-3 Written & Practical Mock Exam', null,
             "• NSDA অ্যাসেসমেন্টের সময়সীমা মেনে বাংলা-ইংরেজি টাইপিং, Word, Excel ও PowerPoint মক টেস্ট দিতে পারবে।",
             "NSDA Assessment Guide: Demonstration, Written Test (MCQ/SQ) এবং Time Management।",
             "কাজ-ক: নির্ধারিত সময়ে বাংলা ও ইংরেজি টাইপিং স্পিড টেস্ট + Excel ও Word জব শিট সম্পন্ন।",
             "১. NSDA অ্যাসেসমেন্টে ব্যবহারিকের পাশাপাশি আর কী কী অংশ থাকে?",
             "☐ নির্ধারিত সময়ে মক টেস্ট সম্পন্ন করেছে"],

            [60, 'মডিউল ৯ — রিভিশন, ট্রাবলশুটিং ও ফাইনাল প্রজেক্ট', 'Module 9 — Troubleshooting & Final Assessment', 'ফাইনাল অ্যাসেসমেন্ট ও পোর্টফোলিও রিভিউ', 'Final Practical Assessment & Portfolio Review', null,
             "• NSDA Level-3 কম্পিউটার অপারেশন অ্যাসেসমেন্টের আদলে পূর্ণাঙ্গ ব্যবহারিক, লিখিত (MCQ/SQ) ও মৌখিক পরীক্ষা দিতে পারবে।",
             "সম্পূর্ণ ৫৯ ক্লাসের সমন্বিত রিভিউ: বাংলা-ইংরেজি টাইপিং, MS Word ডকুমেন্ট, Excel হিসাব-নিকাশ, PowerPoint স্লাইড, Email ও OSH।",
             "কাজ-ক: নির্ধারিত সময়ে ১টি Word ডকুমেন্ট, ১টি Excel মার্কশিট/স্যালারি শিট, ১টি ৩-স্লাইড PowerPoint ও একটি ফরমাল ইমেইল তৈরি ও জমা।",
             "১. মক ভাইভা: প্রতিটি মডিউল থেকে মৌখিক প্রশ্নোত্তর ও চেকলিস্ট চূড়ান্ত মূল্যায়ন।",
             "☐ সকল মডিউলের ব্যবহারিক কাজ নির্ধারিত সময়ে সম্পন্ন\n☐ লিখিত ও মৌখিক মূল্যায়নে উত্তীর্ণ"],
        ];

        $classIds = [];
        foreach ($classes as $row) {
            $driveUrl = $row[5] ? 'https://drive.google.com/file/d/' . $row[5] . '/view' : null;
            DB::table('course_training_classes')->updateOrInsert(
                ['course_id' => $courseId, 'class_number' => $row[0]],
                [
                    'module_name' => $row[1],
                    'module_name_en' => $row[2],
                    'title' => $row[3],
                    'title_en' => $row[4],
                    'class_type' => 'তাত্ত্বিক আলোচনা + প্রদর্শন + ব্যবহারিক',
                    'learning_outcomes' => $row[6],
                    'theory_topics' => $row[7],
                    'practical_tasks' => $row[8],
                    'oral_questions' => $row[9],
                    'checklist' => $row[10],
                    'drive_file_url' => $driveUrl,
                    'is_active' => 1,
                    'updated_at' => $now,
                    'created_at' => $now,
                ]
            );
            $rec = DB::table('course_training_classes')
                ->where('course_id', $courseId)
                ->where('class_number', $row[0])
                ->first();
            if ($rec) {
                $classIds[$row[0]] = $rec->id;
            }
        }

        // Seed initial batch-wise completion for demo student's batch (classes 1..12 completed)
        $demoUser = DB::table('users')->where('email', 'student.demo@innovacomputersbd.com')->first();
        $demoStudent = $demoUser ? DB::table('students')->where('user_id', $demoUser->id)->first() : null;
        $batchId = $demoStudent && $demoStudent->batch_id ? (int) $demoStudent->batch_id : 1;

        for ($i = 1; $i <= 12; $i++) {
            if (!isset($classIds[$i])) {
                continue;
            }
            DB::table('batch_class_completions')->updateOrInsert(
                ['batch_id' => $batchId, 'training_class_id' => $classIds[$i]],
                [
                    'course_id' => $courseId,
                    'is_completed' => 1,
                    'completed_date' => date('Y-m-d', strtotime('-' . (13 - $i) . ' days')),
                    'remarks' => 'Batch class completed & practical verified',
                    'updated_at' => $now,
                    'created_at' => $now,
                ]
            );
        }
    }
}
