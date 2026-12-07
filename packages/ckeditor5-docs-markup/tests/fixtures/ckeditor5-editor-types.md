---
category: setup
menu-title: Editor types
meta-title: Editor types | CKEditor 5 Documentation
meta-description: Learn more about available CKEditor 5 editor types.
order: 25
modified_at: 2026-04-29
---

# Editor types

CKEditor&nbsp;5 offers six ready-made editor types: classic, inline, balloon, balloon block, decoupled (document), and multi-root. They differ in their user interface and editing approach, and some features are only available with certain types.

Editor types are imported from the main `ckeditor5` package, the same way features are imported, as shown in the {@link getting-started/integrations-cdn/quick-start Quick start} guide.

Other custom-tailored editor types can be made using the {@link framework/external-ui CKEditor&nbsp;5 Framework}.

<info-box>
	If you are unsure which editor type to choose, try the [CKEditor&nbsp;5 Builder](https://ckeditor.com/ckeditor-5/builder/?redirect=docs). It lets you quickly view and experiment with different presets.
</info-box>

## Classic editor

The classic editor is what most users traditionally learned to associate with a rich-text editor &ndash; a toolbar with an editing area placed in a specific position on the page, usually as a part of a form that you use to submit some content to the server.

{@img assets/img/editor-type-classic.png 800 Classic editor type.}

<snippet-footer>
	See an {@link examples/builds/classic-editor example of the classic editor} in action.
</snippet-footer>

Use the following import to put the classic editor on your page:

<code-switcher>
```js
import {
	ClassicEditor,
	Essentials,
	Bold,
	Italic,
	Font,
	Paragraph
} from 'ckeditor5';

ClassicEditor
.create( {
attachTo: document.querySelector( '#editor' ),
licenseKey: '<YOUR_LICENSE_KEY>',
plugins: [ Essentials, Bold, Italic, Font, Paragraph ],
toolbar: [ 'bold', 'italic' ]
} )
.then( editor => {
console.log( 'The classic editor initialized', editor );
} )
.catch( error => {
console.error( error );
} );

```
</code-switcher>
```
