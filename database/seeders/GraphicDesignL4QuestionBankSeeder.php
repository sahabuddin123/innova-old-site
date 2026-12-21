<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class GraphicDesignL4QuestionBankSeeder extends Seeder
{
    public function run(): void
    {
        $courseId = 23; // Graphic design for freelancing (Level 4)

        DB::table('course_questions')->where('course_id', $courseId)->delete();

        $mcqs = [
            // GU008L2V1: Work in a team environment (10 MCQs)
            ['What is the primary goal of working effectively in a team environment?', 'Achieving shared project goals through collaboration', 'Working in isolation', 'Avoiding feedback', 'Competing against teammates', 'A'],
            ['Which communication skill is essential for resolving misunderstandings in a design team?', 'Active listening and clear feedback', 'Ignoring teammates', 'Shouting in meetings', 'Withholding project files', 'A'],
            ['In a creative team, why are roles and responsibilities defined at the start of a project?', 'To prevent duplication of work and clarify accountability', 'To slow down delivery', 'To eliminate deadlines', 'To reduce software licenses', 'A'],
            ['Which tool is commonly used by remote freelance design teams to track tasks and deadlines?', 'Trello / Asana / Jira', 'MS Paint', 'Calculator', 'Windows Media Player', 'A'],
            ['What should a team member do if they realize they will miss a project deadline?', 'Inform the team lead early and propose a recovery plan', 'Stay silent until after the deadline', 'Delete the project', 'Blame the client', 'A'],
            ['Why is version control and consistent file naming important in team design projects?', 'So every member accesses the latest approved assets without overwriting work', 'To increase file corruption', 'To hide layers', 'To reduce image resolution', 'A'],
            ['What is constructive critique in a graphic design team?', 'Providing specific, actionable feedback focused on improving the design', 'Making personal attacks', 'Saying everything is bad without reason', 'Copying another designer’s work', 'A'],
            ['Which behavior builds trust within a cross-functional team?', 'Reliability, transparency, and respecting commitments', 'Missing meetings regularly', 'Sharing client credentials publicly', 'Refusing to share source files', 'A'],
            ['When collaborating with copywriters and developers, what should a designer provide?', 'Organized design specs, assets, fonts, and style guides', 'Unlabeled flat screenshots only', 'Corrupted files', 'Password-locked PDFs without fonts', 'A'],
            ['What is the benefit of diversity of skills in a freelance design team?', 'Enables tackling complex projects combining branding, UI, and print', 'Causes unnecessary delays', 'Removes the need for a brief', 'Limits creativity', 'A'],

            // GU009L3V1: Practice negotiation skill (10 MCQs)
            ['What is a "win-win" negotiation outcome with a freelance client?', 'Both the client and designer feel satisfied with value, scope, and price', 'Only the designer profits', 'Only the client gets free work', 'Both parties cancel the contract', 'A'],
            ['Before negotiating a project rate with a client, what should a freelancer prepare first?', 'Clear scope of work, deliverables, timeline, and minimum acceptable rate', 'Random guesses', 'No contract', 'Unverified templates', 'A'],
            ['What does "scope creep" mean in freelance graphic design?', 'Unplanned extra requests added by the client without adjusting budget or timeline', 'Using a wider canvas', 'Increasing DPI from 72 to 300', 'Exporting SVG files', 'A'],
            ['How should a freelancer professionally handle a client asking for extra revisions beyond the agreed limit?', 'Politely reference the contract and offer an additional revision package/quote', 'Do unlimited free work forever', 'Ignore the client', 'Delete all previous files', 'A'],
            ['What does BATNA stand for in negotiation?', 'Best Alternative To a Negotiated Agreement', 'Basic Agreement To New Assets', 'Best Approach To Network Access', 'Business Account Transfer Notice', 'A'],
            ['Why is a written contract or milestone agreement vital before starting freelance work?', 'It protects payment terms, revision limits, and intellectual property rights', 'It slows down Photoshop', 'It replaces design software', 'It is only for physical print shops', 'A'],
            ['When a client says your price is too high, what is a professional negotiation response?', 'Explain the business value, deliverables, and offer tiered scope options', 'Immediately cut the price by 80%', 'Argue aggressively', 'Hang up immediately', 'A'],
            ['Which payment structure reduces risk for freelancers on large Level-4 design projects?', 'Milestone payments (e.g., 30-50% upfront deposit, balance on delivery)', '100% payment 6 months after delivery', 'No written invoice', 'Cash only without receipt', 'A'],
            ['During client negotiation, why is active listening important?', 'It uncovers the client’s true business goals and priorities', 'It wastes time', 'It avoids asking questions', 'It hides project costs', 'A'],
            ['What should be clarified regarding source files (AI/PSD) during negotiation?', 'Whether source files are included in the base fee or priced separately', 'Never mention file formats', 'Send only corrupted files', 'Delete source files after export', 'A'],

            // OUGDF001L4V1: Create Event Material (20 MCQs)
            ['Which color mode must be used when designing printed event banners, flyers, and backdrops?', 'CMYK', 'RGB', 'Indexed Color', 'HSB', 'A'],
            ['What is the standard resolution (DPI/PPI) required for high-quality printed event flyers and brochures?', '300 DPI', '72 DPI', '96 DPI', '1500 DPI only', 'A'],
            ['What is "Bleed" in print event material design?', 'Extra margin (typically 3mm or 0.125 in) beyond the trim edge so no white border appears after cutting', 'A blur filter', 'A color gradient', 'A font style', 'A'],
            ['What is the "Safe Zone" (Margin) in event invitation or poster design?', 'Inner margin where important text and logos are kept safe from trimming', 'The area outside the artboard', 'The RGB color gamut', 'The trash bin', 'A'],
            ['Which software is best suited for vector-based event logos, standee banners, and scalable signage?', 'Adobe Illustrator', 'Adobe Premiere Pro', 'MS Excel', 'Audacity', 'A'],
            ['For a large outdoor PVC event banner (e.g., 10 ft x 4 ft), why is designing at 1:10 scale at 300 DPI common?', 'Keeps file size manageable while maintaining sharp print output at full size', 'Makes text unreadable', 'Converts CMYK to RGB', 'Removes vector paths', 'A'],
            ['Which event material typically includes speaker schedules, venue map, and session details?', 'Event Brochure / Program Schedule', 'Favicon', 'Email signature', 'Watermarked thumbnail', 'A'],
            ['What information is mandatory on an official event invitation card?', 'Event title, date, time, venue, RSVP/contact details, and host branding', 'Only a background photo', 'Random placeholder text', 'Printer serial number', 'A'],
            ['What is a "Roll-up Standee" commonly sized at for events and conferences?', '33 x 79 inches (approx. 85 x 200 cm) or 2.5 x 6 ft', '16 x 16 pixels', 'A7 stamp size', '1920 x 1080 px', 'A'],
            ['When preparing an event flyer for a commercial print press, why should fonts be converted to outlines/curves?', 'To prevent missing font substitution errors at the print house', 'To increase spelling errors', 'To change CMYK to RGB', 'To blur the text', 'A'],
            ['Which file format is industry standard for sending print-ready event materials to a press?', 'Print-Ready PDF (PDF/X-1a or High Quality Print with crop marks & bleed)', 'GIF', 'PNG-8', 'MP4', 'A'],
            ['What is the purpose of Visual Hierarchy in an event poster?', 'Guides the viewer’s eye first to the headline, then date/venue, then details', 'Makes every word the exact same size', 'Hides the event date', 'Removes contrast', 'A'],
            ['Which color mode is used for digital event materials like Facebook event covers and Instagram stories?', 'RGB', 'CMYK', 'Pantone Spot only', 'Grayscale', 'A'],
            ['What is the standard aspect ratio for a vertical Instagram/WhatsApp event story banner?', '9:16 (1080 x 1920 px)', '16:9 (1920 x 1080 px)', '1:1', '4:3', 'A'],
            ['What is an event "ID Badge / Lanyard Card" used for?', 'Identifying attendees, VIPs, speakers, and staff at the venue', 'Web SEO', 'Audio mixing', 'Database indexing', 'A'],
            ['Which typography rule improves readability on an event backdrop seen from a distance?', 'Bold sans-serif headings with high contrast against the background', 'Thin cursive script in low contrast', '8pt body text', 'Overlapping paragraphs', 'A'],
            ['What are "Crop Marks" (Trim Marks) on a print PDF?', 'Corner lines showing the printer exactly where to cut the paper', 'Spellcheck underlines', 'Gridlines in Excel', 'Watermark lines', 'A'],
            ['When designing a Stage Backdrop for an event, where should key logos and titles be placed?', 'In the upper/center safe area so podiums and speakers do not block them', 'At the very bottom edge', 'Outside the bleed', 'Behind a dark overlay', 'A'],
            ['Which unit of measurement is standard for print layout in Bangladesh and international print?', 'Inches / Millimeters (mm)', 'Pixels only', 'Em / Rem', 'Kilobytes', 'A'],
            ['What should be checked during "Preflight" before exporting event materials for print?', 'Color mode (CMYK), image resolution (300 DPI), bleed, and missing fonts/links', 'Browser cache', 'Wi-Fi speed', 'Screen brightness', 'A'],

            // OUGDF002L4V1: Perform Advanced Image Editing (25 MCQs)
            ['In Adobe Photoshop, which selection tool is most accurate for isolating complex hair or fur from a background?', 'Select and Mask (Refine Edge Brush)', 'Rectangular Marquee Tool', 'Paint Bucket Tool', 'Crop Tool', 'A'],
            ['What is the key benefit of using Layer Masks instead of the Eraser Tool in Photoshop?', 'Non-destructive editing—hidden pixels can be restored anytime', 'Permanently deletes pixels', 'Flattens all layers', 'Reduces bit depth to 1-bit', 'A'],
            ['In a Layer Mask, what does painting with pure Black (#000000) do?', 'Hides/conceals the masked area of that layer', 'Reveals the layer completely', 'Applies Gaussian Blur', 'Converts to Smart Object', 'A'],
            ['In a Layer Mask, what does painting with pure White (#FFFFFF) do?', 'Reveals the masked area of that layer', 'Deletes the layer', 'Inverts colors', 'Locks the canvas', 'A'],
            ['Why should an image layer be converted to a Smart Object before applying filters or scaling?', 'Allows non-destructive resizing and editable Smart Filters without quality loss', 'Compresses the image to JPEG', 'Removes all alpha channels', 'Converts to grayscale', 'A'],
            ['Which Photoshop tool uses a Pen path for razor-sharp, precise product clipping paths?', 'Pen Tool (P)', 'Magic Wand Tool', 'Smudge Tool', 'Dodge Tool', 'A'],
            ['What is "Frequency Separation" used for in advanced portrait retouching?', 'Separates high-frequency texture (pores/hair) from low-frequency color/tone', 'Increases file size only', 'Removes all contrast', 'Converts RGB to CMYK', 'A'],
            ['Which retouching tool seamlessly removes blemishes by blending surrounding texture and lighting?', 'Spot Healing Brush / Healing Brush Tool', 'Burn Tool', 'Gradient Tool', 'Eyedropper Tool', 'A'],
            ['What is the "Clone Stamp Tool" used for in advanced image editing?', 'Sampling pixels from one area and painting an exact copy onto another area', 'Changing document DPI', 'Adding drop shadows', 'Creating vector text', 'A'],
            ['Which adjustment layer is best for correcting overall brightness, contrast, and tonal range using shadows, midtones, and highlights?', 'Levels or Curves', 'Posterize', 'Threshold', 'Invert', 'A'],
            ['What does the "Curves" adjustment layer allow that "Brightness/Contrast" cannot?', 'Precise control over multiple tonal points and individual RGB/CMYK channels', 'Resizing the canvas', 'Creating 3D extrusions', 'Exporting SVG', 'A'],
            ['Which Photoshop adjustment targets specific colors (e.g., Reds, Blues, Greens) for saturation and lightness?', 'Hue/Saturation', 'Threshold', 'Desaturate', 'Sharpen', 'A'],
            ['What does "Dodge" and "Burn" mean in photo retouching?', 'Dodge lightens areas; Burn darkens areas for depth and contouring', 'Dodge deletes layers; Burn crops', 'Both blur the image', 'Both convert to black and white', 'A'],
            ['Which Blending Mode hides white pixels and keeps dark shadows, ideal for adding scanned signatures or shadows?', 'Multiply', 'Screen', 'Difference', 'Exclusion', 'A'],
            ['Which Blending Mode hides pure black pixels and keeps bright highlights, ideal for light flares and glows?', 'Screen', 'Multiply', 'Darken', 'Color Burn', 'A'],
            ['What is "Content-Aware Fill" used for in Photoshop?', 'Intelligently filling a selected area with matching surrounding background pixels', 'Adding a watermark', 'Changing font size', 'Creating a PDF', 'A'],
            ['Which file format preserves all Photoshop layers, masks, smart objects, and adjustment layers?', 'PSD (.psd)', 'JPEG (.jpg)', 'BMP (.bmp)', 'GIF (.gif)', 'A'],
            ['Which web image format supports lossless compression and full alpha transparency?', 'PNG (.png)', 'JPEG (.jpg)', 'RAW', 'TIFF without alpha', 'A'],
            ['What is a "Clipping Mask" in Photoshop?', 'Uses the shape/transparency of a base layer to mask the layer(s) above it', 'A print bleed line', 'A keyboard shortcut', 'A brush preset', 'A'],
            ['What does "Camera Raw Filter" allow you to adjust non-destructively on a Smart Object?', 'Exposure, White Balance, Clarity, Texture, Noise Reduction, and Color Grading', 'Page margins', 'Mail Merge fields', 'Table borders', 'A'],
            ['When creating a realistic composite of two photos, what three elements must match?', 'Lighting direction/color, perspective/scale, and shadows/depth of field', 'Font family only', 'File name length', 'Monitor brand', 'A'],
            ['Which tool straightens a crooked horizon or adjusts lens perspective distortion?', 'Crop Tool (Straighten) / Perspective Warp', 'Brush Tool', 'Paint Bucket', 'Type Tool', 'A'],
            ['What is "Color Cast" in a photograph?', 'An unwanted tint of a particular color (e.g., too yellow or blue) affecting the whole image', 'A vector stroke', 'A bleed margin', 'A layer group', 'A'],
            ['Which color space is standard for web and digital screen delivery of edited photos?', 'sRGB', 'ProPhoto RGB only', 'CMYK', 'Lab Color', 'A'],
            ['What does "Unsharp Mask" or "High Pass" filter do in final image output?', 'Enhances edge contrast to sharpen image details', 'Blurs the entire photo', 'Removes all colors', 'Deletes metadata', 'A'],

            // OUGDF003L4V1: Create Publication Design (25 MCQs)
            ['Which Adobe application is the industry standard for multi-page publication design (books, magazines, catalogs)?', 'Adobe InDesign', 'Adobe Audition', 'Adobe After Effects', 'MS Paint', 'A'],
            ['What is a "Master Page" (Parent Page) in publication design?', 'A template page containing repeating elements like headers, footers, and page numbers', 'The last page of a book', 'A single raster image', 'A print ink cartridge', 'A'],
            ['What does "Gutter" refer to in a multi-page magazine or book spread?', 'The inner margin/space between facing pages or columns where binding occurs', 'The outer bleed edge', 'The headline font', 'A color swatch', 'A'],
            ['Why are Grid Systems (e.g., 12-column or modular grids) used in publication design?', 'To create consistent alignment, balance, and visual rhythm across pages', 'To force every page to look messy', 'To remove margins', 'To lower DPI', 'A'],
            ['What is "Leading" in typography?', 'The vertical space between lines of text', 'The space between two specific letters', 'The thickness of a stroke', 'The width of a column', 'A'],
            ['What is "Kerning" in typography?', 'Adjusting the horizontal space between a specific pair of characters', 'Vertical line spacing', 'Paragraph indentation', 'Page numbering', 'A'],
            ['What is "Tracking" in typography?', 'Uniformly adjusting spacing across a range of characters or an entire word/paragraph', 'Drawing vector shapes', 'Cropping photos', 'Printing duplex', 'A'],
            ['In publication layout, what is a "Widow" or "Orphan"?', 'A single word or short line left alone at the top or bottom of a column/page', 'A missing image link', 'A spot color', 'A saddle-stitch staple', 'A'],
            ['Which feature in InDesign automatically links overflowing text from one text frame to another?', 'Text Threading (Overset Text link)', 'Live Paint', 'Magic Wand', 'Feathering', 'A'],
            ['Why are "Paragraph Styles" and "Character Styles" essential in long publications?', 'Ensure consistent typography and allow instant global formatting updates', 'Increase manual work', 'Convert text to pixels', 'Remove page numbers', 'A'],
            ['What does "Text Wrap" do in publication design?', 'Makes body text flow cleanly around an image or graphic frame', 'Deletes the image', 'Converts text to uppercase', 'Locks the document', 'A'],
            ['What is "Saddle Stitch" binding best suited for?', 'Thin booklets, brochures, and magazines (multiples of 4 pages) stapled along the spine', '500-page hardcover encyclopedias', 'Single-sheet flyers', 'Roll-up banners', 'A'],
            ['What is "Perfect Binding" commonly used for?', 'Paperback books, thick catalogs, and magazines with a flat glued spine', 'Business cards', '2-page leaflets', 'Stickers', 'A'],
            ['When designing a book cover with a glued spine, what must be included in the full spread width?', 'Back Cover + Spine Width + Front Cover (plus Bleed)', 'Front Cover only', 'Header + Footer only', 'Pixels only', 'A'],
            ['Why must black body text in a print publication be set to 100% K (Black) rather than 4-color Rich Black?', 'Prevents registration misalignments and keeps small text crisp', 'Makes text invisible', 'Converts it to RGB', 'Increases ink bleeding', 'A'],
            ['What is "Facing Pages" (Spreads) in InDesign?', 'Viewing left and right pages side by side as they appear in an open book or magazine', 'Single-sided posters', 'Web banners', 'Social media icons', 'A'],
            ['What does "Package" in Adobe InDesign do before sending a project to a client or printer?', 'Collects the INDD file, all linked images, fonts, and a PDF/IDML into one organized folder', 'Compresses everything into a JPEG', 'Deletes unused swatches', 'Uploads to Instagram', 'A'],
            ['Which file format allows opening an InDesign layout in older versions of InDesign?', 'IDML (.idml)', 'PSD (.psd)', 'AI (.ai)', 'PNG (.png)', 'A'],
            ['What is a "Drop Cap" in magazine/editorial typography?', 'A large decorative first letter at the start of a paragraph dropping across multiple lines', 'A lowercase footnote', 'A missing glyph error', 'A page bleed', 'A'],
            ['What does "Slug" area hold in an InDesign print document?', 'Non-printing production notes, job info, or sign-off instructions outside the bleed', 'Main headline text', 'Body copy', 'Logo watermark', 'A'],
            ['What is "Imposition" in commercial publication printing?', 'Arranging pages on a large press sheet so they fold and trim in the correct reading order', 'Adding a drop shadow', 'Saving as PNG', 'Changing font color', 'A'],
            ['Why should linked images in a publication stay in CMYK TIFF/PSD/PDF format?', 'Ensures accurate print color reproduction and high resolution', 'Reduces print sharpness', 'Enables animation', 'Converts text to curves', 'A'],
            ['What is a "Pull Quote" in editorial layout?', 'A brief, attention-grabbing excerpt from the article styled larger to engage readers', 'A footnote citation', 'A copyright notice', 'A barcode', 'A'],
            ['In a bilingual (Bangla + English) publication, what font consideration is critical?', 'Using Unicode-compliant Bangla fonts alongside harmonious English typefaces with matched x-height/leading', 'Using legacy non-Unicode fonts without embedding', 'Setting leading to 0pt', 'Avoiding paragraphs', 'A'],
            ['What is the minimum recommended page count increment for Saddle Stitch booklet printing?', 'Multiples of 4 pages (4, 8, 12, 16, etc.)', 'Multiples of 3 pages', 'Multiples of 5 pages', 'Prime numbers only', 'A'],

            // OUGDF004L4V1: Create Mockup (10 MCQs)
            ['What is the main purpose of creating a Design Mockup for a client presentation?', 'To showcase how the flat design looks in a realistic real-world environment (e.g., packaging, t-shirt, billboard)', 'To replace print-ready PDFs', 'To reduce resolution to 10 DPI', 'To hide the logo', 'A'],
            ['In Adobe Photoshop, which feature is the core building block of reusable editable mockups?', 'Smart Objects', 'Eraser Tool', 'Magic Wand', 'Indexed Color', 'A'],
            ['How do you replace the artwork inside a PSD Smart Object mockup?', 'Double-click the Smart Object layer thumbnail, place your design, save (Ctrl+S), and close the tab', 'Flatten the image and paint over it', 'Use the Crop Tool', 'Change the file extension to .txt', 'A'],
            ['Which Photoshop transform tool bends artwork smoothly around a curved bottle, mug, or book spine?', 'Warp / Cylindrical Warp', 'Slice Tool', 'Eyedropper', 'Hand Tool', 'A'],
            ['Why are "Multiply" and "Screen" blending modes applied to mockup shadow and highlight layers?', 'To preserve realistic folds, lighting, and surface textures over the inserted design', 'To delete the background', 'To change text spelling', 'To convert CMYK to Grayscale', 'A'],
            ['What does "Vanishing Point" filter in Photoshop help with when creating perspective mockups?', 'Pasting and aligning flat graphics onto angled 3D planes like boxes, walls, and buildings', 'Recording audio', 'Creating Mail Merge', 'Writing formulas', 'A'],
            ['When presenting a packaging mockup to a freelance client, what background and lighting work best?', 'Clean studio lighting, soft natural shadows, and uncluttered neutral or context-relevant background', 'Cluttered distracting neon patterns', 'Low-res pixelated screenshots', 'No shadows at all', 'A'],
            ['Which tool adjusts the 4 corners of a flat UI screen or poster design to fit an angled phone/billboard mockup?', 'Distort / Free Transform (Ctrl+T + Ctrl-drag corners)', 'Paint Bucket', 'Dodge Tool', 'Sharpen Tool', 'A'],
            ['Why should mockup files be delivered alongside (not instead of) final vector/print production files?', 'Clients need mockups for marketing/preview, while printers/developers need clean source/production files', 'Mockups are print-ready PDFs', 'Printers only accept 72 DPI mockups', 'Vector files cannot be zoomed', 'A'],
            ['What is the advantage of organizing a mockup PSD with color-coded and named Layer Groups?', 'Makes it easy for clients or team members to swap designs, change background colors, and toggle shadows', 'Increases render errors', 'Locks Photoshop', 'Removes Smart Objects', 'A'],
        ];

        $sqs = [
            // GU008L2V1: Work in a team environment (6 SQs)
            ['What are the key elements of effective teamwork in a graphic design project?', 'Clear communication, defined roles, mutual respect, active listening, shared file standards, and meeting deadlines.'],
            ['Why is a standardized file naming and folder structure important in a team?', 'It prevents confusion, avoids overwriting work, and lets any teammate quickly locate the latest source and export files.'],
            ['How should conflicts or creative disagreements be resolved in a design team?', 'Focus on the client brief and project goals, listen objectively to all viewpoints, test alternatives, and agree on the best solution professionally.'],
            ['What is the role of a design style guide when multiple designers work on the same brand?', 'It documents exact logo usage, color codes (CMYK/RGB/Hex), typography, and spacing rules so all deliverables stay consistent.'],
            ['What should you do if a teammate is falling behind on a shared deadline?', 'Communicate supportively, inform the project lead if needed, and help redistribute or clarify tasks to meet the team deadline.'],
            ['Name three online collaboration tools used by freelance creative teams.', 'Trello/Asana for task tracking, Figma/Google Drive for shared design assets, and Slack/Zoom for team communication.'],

            // GU009L3V1: Practice negotiation skill (6 SQs)
            ['What does a "win-win" negotiation mean for a freelance graphic designer?', 'An agreement where the client receives high-value design deliverables within budget and the freelancer is fairly compensated with clear terms.'],
            ['What is scope creep and how do you prevent it?', 'Scope creep is adding extra unquoted work during a project. Prevent it with a detailed written scope, revision limits, and change-order pricing.'],
            ['List four key items every freelance design agreement should include.', 'Deliverables/file formats, total fee and payment milestones, number of included revisions, and timeline/intellectual property rights.'],
            ['How do you justify your price when a client asks for a discount?', 'Highlight the business ROI, quality, and time required, and offer adjusted scope options (fewer deliverables) rather than undervaluing your work.'],
            ['What is BATNA in negotiation and why is it useful?', 'Best Alternative To a Negotiated Agreement—knowing your fallback option prevents accepting unfair terms or underpriced work.'],
            ['Why is taking a 30–50% upfront deposit standard practice in freelancing?', 'It confirms client commitment, covers initial production time, and reduces non-payment risk.'],

            // OUGDF001L4V1: Create Event Material (10 SQs)
            ['What is the difference between RGB and CMYK color modes in event design?', 'RGB (Red, Green, Blue) is additive color for screens/digital banners; CMYK (Cyan, Magenta, Yellow, Key/Black) is subtractive ink color for print materials.'],
            ['Explain "Bleed" and "Safe Zone" in print event materials.', 'Bleed (typically 3mm/0.125 in) extends artwork past the trim line to avoid white edges after cutting; Safe Zone keeps critical text/logos safely inside the trim.'],
            ['Why must fonts be converted to outlines (curves) before sending event files to a print shop?', 'Converting text to vector outlines prevents missing-font substitutions if the printer does not have the exact font installed.'],
            ['What resolution is required for standard printed flyers vs. large outdoor banners?', 'Standard flyers/brochures require 300 DPI at 100% size; large outdoor banners are often designed at 1:10 scale at 300 DPI (30 DPI effective at full size).'],
            ['List five essential details that must appear on an event invitation card.', 'Event name, date and time, venue/location, host/organizer logo, and RSVP or contact information.'],
            ['What is a Preflight check in event material production?', 'Verifying color mode (CMYK), resolution (300 DPI), bleed/crop marks, embedded/outlined fonts, and linked images before exporting print PDFs.'],
            ['What are Crop Marks and why do printers need them?', 'Crop marks are thin corner lines outside the trim area indicating exactly where the guillotine should cut the printed sheet.'],
            ['Why should a Stage Backdrop keep key logos and text in the upper-center area?', 'Because podiums, speakers, and stage furniture often block the lower third of the backdrop.'],
            ['Name four common printed and digital materials created for a corporate conference.', 'Printed: Roll-up standee, backdrop, brochure/schedule, ID badge. Digital: Facebook event cover, Instagram story, email header.'],
            ['Which PDF preset is recommended for commercial offset printing?', 'PDF/X-1a or High Quality Print with CMYK profile, 300 DPI images, crop marks, and bleed included.'],

            // OUGDF002L4V1: Perform Advanced Image Editing (11 SQs)
            ['Why is non-destructive editing preferred over destructive editing in Photoshop?', 'Non-destructive editing using Layer Masks, Smart Objects, and Adjustment Layers preserves original pixels so edits can be modified or reversed anytime.'],
            ['Explain how a Layer Mask works using Black, White, and Gray.', 'White reveals the layer, Black hides the layer, and shades of Gray create partial transparency/soft transitions.'],
            ['What is a Smart Object in Photoshop and name two advantages of using it.', 'A Smart Object wraps image/vector data inside a container. Advantages: lossless scaling and editable non-destructive Smart Filters.'],
            ['What is Frequency Separation and when is it used?', 'A retouching technique that splits an image into high-frequency texture and low-frequency color/tone layers, used for natural skin and product retouching.'],
            ['What is the difference between a Layer Mask and a Clipping Mask?', 'A Layer Mask uses a grayscale pixel mask attached to one layer, while a Clipping Mask uses the transparency/shape of a base layer to mask layers stacked above it.'],
            ['When isolating hair or fur from a complex background, which Photoshop workflow works best?', 'Create a rough selection, open Select and Mask, use the Refine Edge Brush along the hair edges, enable Decontaminate Colors if needed, and output to a Layer Mask.'],
            ['How do Multiply and Screen blending modes behave in compositing?', 'Multiply darkens and makes white transparent (great for shadows); Screen lightens and makes black transparent (great for light glows/flares).'],
            ['What is a Clipping Path in e-commerce product editing?', 'A closed vector path drawn with the Pen Tool around a product to cleanly isolate it from its background for catalogs or marketplaces.'],
            ['What is the difference between Curves and Hue/Saturation adjustment layers?', 'Curves adjusts tonal brightness, contrast, and color balance across shadows/midtones/highlights; Hue/Saturation adjusts color hue, intensity, and lightness.'],
            ['How do you match a subject realistically into a new background in photo manipulation?', 'Match light direction, color temperature/tint, perspective/scale, edge softness, and add realistic contact and cast shadows.'],
            ['Why should final edited images for web be converted to sRGB?', 'Most web browsers and consumer displays render sRGB accurately, preventing washed-out or shifted colors online.'],

            // OUGDF003L4V1: Create Publication Design (11 SQs)
            ['Why is Adobe InDesign preferred over Photoshop for multi-page books and magazines?', 'InDesign handles Master Pages, Paragraph/Character Styles, text threading, facing spreads, and vector typography cleanly with small, print-ready PDF output.'],
            ['What is a Master Page (Parent Page) in InDesign?', 'A reusable template page that holds repeating layout elements like headers, footers, folios/page numbers, and grid guides.'],
            ['Define Leading, Kerning, and Tracking in typography.', 'Leading is vertical space between lines; Kerning is horizontal space between a specific pair of letters; Tracking is uniform letter spacing across a text range.'],
            ['What is the Gutter in a book or catalog layout and why is it important?', 'The inner margin between facing pages or columns; a generous inner gutter prevents text from disappearing into the binding spine.'],
            ['What are Widows and Orphans in publication typesetting?', 'A Widow is a single short line/word at the top of a column/page; an Orphan is the first line of a paragraph stranded at the bottom of a page.'],
            ['Why should Paragraph Styles be used in a 100-page catalog?', 'They enforce consistent font size, leading, and spacing, and let you update the entire document’s styling in one click.'],
            ['Explain the difference between Saddle Stitch and Perfect Binding.', 'Saddle Stitch staples folded sheets along the spine (for thin booklets in multiples of 4 pages); Perfect Binding glues pages into a flat spine (for thicker books/magazines).'],
            ['How do you calculate the full cover spread width for a Perfect Bound book?', 'Full Width = Back Cover Width + Spine Width + Front Cover Width (plus bleed on all outer edges).'],
            ['Why should small black body text be 100% K instead of Rich Black in print?', 'Using 100% K (black ink only) avoids fuzzy edges caused by slight CMYK plate misalignment on press.'],
            ['What does the Package command in InDesign do?', 'Bundles the INDD layout, IDML backup, all linked high-res images, and used fonts into a single organized folder for handoff.'],
            ['What is Text Threading in publication layout?', 'Linking multiple text frames across columns or pages so long copy flows automatically without manual copy-pasting.'],

            // OUGDF004L4V1: Create Mockup (6 SQs)
            ['What is the purpose of a Mockup in graphic design and freelancing?', 'It visualizes a 2D design (logo, packaging, UI, apparel) on a realistic 3D object or scene for client approval and portfolio presentation.'],
            ['Explain the steps to insert a design into a PSD Smart Object mockup.', 'Double-click the Smart Object thumbnail in the Layers panel, place/fit your artwork in the new tab, save (Ctrl+S), and return to the mockup tab.'],
            ['How do you wrap a label realistically around a cylindrical bottle in Photoshop?', 'Convert the label to a Smart Object, use Free Transform > Warp (Cylinder/Arc preset), and blend shadows/highlights using Multiply/Screen layers.'],
            ['What role do Multiply and Screen layers play in a realistic fabric or packaging mockup?', 'Multiply preserves dark creases and shadows over the artwork, while Screen adds realistic highlights and reflections.'],
            ['What is the Vanishing Point filter used for in mockup creation?', 'It defines 3D perspective planes on boxes, walls, or signage so flat graphics automatically align to the perspective.'],
            ['Why should you never send only a mockup image as the final client deliverable?', 'A mockup is a raster preview; the client also needs clean, scalable vector/source and print-ready files for actual production.'],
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
