<link href="https://cdn.jsdelivr.net/npm/quill@2.0.3/dist/quill.snow.css" rel="stylesheet">
<style>
    .quill-wrapper .ql-container { min-height: 180px; background: #fff; font-size: 14px; }
    .quill-wrapper .ql-toolbar { background: #f8f9fc; }
</style>
<script src="https://cdn.jsdelivr.net/npm/quill@2.0.3/dist/quill.js"></script>
<script>
document.addEventListener('DOMContentLoaded', function () {
    var editorIds = @json($editors ?? []);
    var toolbarOptions = [
        [{ 'header': [1, 2, 3, 4, false] }],
        ['bold', 'italic', 'underline', 'strike'],
        [{ 'list': 'ordered' }, { 'list': 'bullet' }],
        [{ 'align': [] }],
        ['link', 'blockquote', 'code-block'],
        ['clean']
    ];

    editorIds.forEach(function (id) {
        var textarea = document.getElementById(id);
        if (!textarea) return;

        var wrapper = document.createElement('div');
        wrapper.className = 'quill-wrapper';
        var editorDiv = document.createElement('div');
        editorDiv.id = 'quill-' + id;
        wrapper.appendChild(editorDiv);

        textarea.style.display = 'none';
        textarea.parentNode.insertBefore(wrapper, textarea.nextSibling);

        var quill = new Quill(editorDiv, {
            theme: 'snow',
            modules: { toolbar: toolbarOptions }
        });

        if (textarea.value && textarea.value.trim() !== '') {
            quill.clipboard.dangerouslyPasteHTML(textarea.value);
        }

        var sync = function () {
            var html = quill.getSemanticHTML ? quill.getSemanticHTML() : quill.root.innerHTML;
            textarea.value = (html === '<p></p>' || html === '<p><br></p>') ? '' : html;
        };

        quill.on('text-change', sync);
        if (textarea.form) {
            textarea.form.addEventListener('submit', sync);
        }
    });
});
</script>
