import { Injectable } from '@angular/core';
import { Observable} from "rxjs";
import {environment} from "../../environments/environment";
import {HttpClient, HttpHeaders} from "@angular/common/http";
import {Router} from "@angular/router";

@Injectable({
  providedIn: 'root'
})
export class GoogleDriveService {
  private CLIENT_ID = environment.clientId;
  private SCOPES = 'https://www.googleapis.com/auth/drive';
  private accessToken: string | null = null;
  private tokenClient: any = null;
  private tokenExpiryTime: number = 0;

  constructor(private http: HttpClient,
              private router: Router) {
    this.initializeTokenClient();
    this.loadTokenFromLocalStorage(); // Load the token from localStorage on service initialization
  }

  private waitForGoogleApi(callback: () => void): void {
    const interval = setInterval(() => {
      if (typeof google !== 'undefined') {
        clearInterval(interval);
        callback();
      }
    }, 100); // Check every 100ms
  }

  // Initialize the GIS token client
  private initializeTokenClient(): void {
    this.waitForGoogleApi(() => {
      this.tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: this.CLIENT_ID,
        scope: this.SCOPES,
        callback: (tokenResponse: any) => {
          this.accessToken = tokenResponse.access_token;
          this.tokenExpiryTime = Date.now() + (tokenResponse.expires_in * 1000);
          console.log('Access token acquired:', this.accessToken);

          if (typeof this.accessToken === "string") {
            localStorage.setItem('accessToken', this.accessToken);
          }
          localStorage.setItem('tokenExpiryTime', this.tokenExpiryTime.toString());

          // Redirect to the 'players' page after successful authentication
          this.router.navigate(['players']);
        },
      });
    });
  }

  // Load the token and expiry time from localStorage
  private loadTokenFromLocalStorage(): void {
    const storedToken = localStorage.getItem('accessToken');
    const storedExpiryTime = localStorage.getItem('tokenExpiryTime');

    if (storedToken && storedExpiryTime) {
      this.accessToken = storedToken;
      this.tokenExpiryTime = parseInt(storedExpiryTime, 10);
      console.log('Loaded token from localStorage');
    }
  }

  // Check if the token is expired
  private isTokenExpired(): boolean {
    console.log(this.tokenExpiryTime);
    return this.tokenExpiryTime ? Date.now() >= this.tokenExpiryTime : true; // Check if current time exceeds expiry time
  }

  // Authenticate and request access token
  authenticate(): Observable<void> {
    return new Observable((observer) => {
      // Ensure that the token client is initialized and the token is available
      if (!this.accessToken || this.isTokenExpired()) {
        console.log('No access token found, requesting token...');
        this.tokenClient.requestAccessToken();
      } else {
        console.log('Access Token is valid');
        // Emit success and complete the observable
        observer.next();
        observer.complete();
      }
    });
  }

  // Load file content from Google Drive
  loadFile(fileId: string): Observable<string> {
    return new Observable((observer) => {
      if (!this.accessToken) {
        observer.error('Access token is not available. Authenticate first.');
        return;
      }

      const headers = new HttpHeaders().set(
        'Authorization',
        `Bearer ${this.accessToken}`
      );

      this.http
        .get(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
          headers,
          responseType: 'text',
        })
        .subscribe( {
        next: (response: any) => {
        console.log('File loaded successfully:', response);
        observer.next(response);
        observer.complete();
      },
      error: (error: any) => {
        console.error('Error loading file:', error);
        observer.error(error);
      }
        });
    });
  }

  // Update file content on Google Drive
  updateFile(fileId: string, content: string): Observable<any> {
    return new Observable((observer) => {
      if (!this.accessToken) {
        observer.error('Access token is not available. Authenticate first.');
        return;
      }

      const boundary = 'foo_bar_baz';
      const delimiter = `\r\n--${boundary}\r\n`;
      const closeDelimiter = `\r\n--${boundary}--`;

      // Metadata for the file
      const metadata = {
        name: 'players.json', // You can change this as needed
        mimeType: 'application/json',
      };

      // Create multipart request body
      const multipartRequestBody =
        delimiter +
        'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
        JSON.stringify(metadata) +
        delimiter +
        'Content-Type: application/json\r\n\r\n' +
        content +
        closeDelimiter;

      const headers = new HttpHeaders()
        .set('Authorization', `Bearer ${this.accessToken}`)
        .set('Content-Type', `multipart/related; boundary=${boundary}`);

      this.http
        .patch(
          `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`,
          multipartRequestBody,
          { headers }
        )
        .subscribe({
            next: (response: any) => {
              console.log('File updated successfully:', response);
              observer.next(response);
              observer.complete();
            },
            error: (error: any) => {
              console.error('Error updating file:', error);
              observer.error(error);
            }
          }
        );
    });
  }
}
