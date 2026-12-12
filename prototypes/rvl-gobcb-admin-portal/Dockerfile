# Stage 1: Build the Angular app
FROM public.ecr.aws/a0y5v3r5/node-22-alpine3.19:latest AS build

# Set the working directory inside the container
WORKDIR /app

# Copy only the package.json and package-lock.json files for dependency installation
COPY package*.json ./

# Install dependencies
RUN npm install --legacy-peer-deps

# Copy the entire application source code
COPY . .

# Install Angular CLI globally (optional if Angular CLI is already in devDependencies)
RUN npm install -g @angular/cli

# Build the Angular app
ARG configuration=production
RUN ng build --configuration=$configuration

# Stage 2: Serve the Angular app with NGINX
FROM public.ecr.aws/a0y5v3r5/nginx-alpine:latest

# Remove default nginx static assets
RUN rm -rf /usr/share/nginx/html/*

# Copy the Angular build output to NGINX's static directory
COPY --from=build /app/dist/ /usr/share/nginx/html

# Copy a custom NGINX configuration file if needed
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Ensure proper permissions for the files
RUN chmod -R 755 /usr/share/nginx/html
# Expose the NGINX port
EXPOSE 8080

# Start the NGINX server
CMD ["nginx", "-g", "daemon off;"]
