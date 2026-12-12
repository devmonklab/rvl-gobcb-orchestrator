import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';

@Injectable({
  providedIn: 'root'
})
export class ProgramVenueMappingService {

 resourceUrl: string = '';
 
  constructor( 
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
   }

}
