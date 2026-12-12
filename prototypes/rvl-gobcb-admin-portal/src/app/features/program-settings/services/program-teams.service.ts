import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class ProgramTeamsService {

 resourceUrl: string = '';

  constructor( 
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
   }
   
}
