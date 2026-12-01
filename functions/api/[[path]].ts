// Cloudflare Pages Function: used when AutoLens is deployed as a Pages project.
import { handleApi } from '../../server/proxy';

export const onRequest: PagesFunction = ({ request, waitUntil }) => handleApi(request, waitUntil);
