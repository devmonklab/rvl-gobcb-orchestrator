import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { DomSanitizer, SafeHtml } from "@angular/platform-browser";
import { map, Observable } from "rxjs";

@Injectable({
    providedIn: 'root'
})
export class SvgRenderService {

    private readonly http: HttpClient = inject(HttpClient);
    private readonly sanitizer: DomSanitizer = inject(DomSanitizer);

    svgRender(url: string): Observable<SafeHtml> {
        return this.http.get(url, { responseType: 'text' }).pipe(
            map(svg => this.sanitizer.bypassSecurityTrustHtml(this.addDimensionsToSvg(svg, '80%', '80%')))

        );
    }

    private addDimensionsToSvg(svgContent: string, width: string, height: string): string {
        return svgContent.replace('<svg', `<svg width="${width}" height="${height}"`);
      }
}