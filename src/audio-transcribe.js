import React, { useState, useEffect } from "react";
import logo from "./OHSU_logo.png";
import upload_icon from "./upload_icon.svg";
import "./styles.css";


const AudioTranscribe = () => {
  const [step, setStep] = useState(1); // State to track the current step
  const [uploadedFile, setUploadedFile] = useState(null); // State to save the uploaded file
  const [uploading, setUploading] = useState(false); // State to show uploading status
  const [checkingTranscript, setCheckingTranscript] = useState(false); // State to indicate transcript checking
  const [presignedUrl, setPresignedUrl] = useState(null); // State to save transcript HEAD URL
  const [TranscriptGetUrl, setTranscriptGetUrl] = useState(null); // State to save transcript Get URL
  const [progressNoteHeadUrl, setProgressNoteHeadUrl] = useState(null); // Head URL for progress note
  const [progressNoteGetUrl, setProgressNoteGetUrl] = useState(null); // Get URL for progress note
  const [progressNoteAvailable, setProgressNoteAvailable] = useState(false); // Status for progress note availability

  // Fetch the presigned URLs
  const fetchPresignedUrl = async (url, method = "GET") => {
    try {
      const response = await fetch(url, { method });
      if (!response.ok) {
        throw new Error("Failed to fetch presigned URL");
      }
      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error fetching presigned URL:", error);
      throw error;
    }
  };

  // Upload file to S3 using the presigned URL
  const uploadToS3 = async (presignedUrl, file) => {
    try {
      const headers = {
        "Content-Type": file.type || "audio/mpeg",
      };

      const response = await fetch(presignedUrl, {
        method: "PUT",
        headers,
        body: file,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to upload file to S3. Status: ${response.status}. Error: ${errorText}`
        );
      }

      console.log("File uploaded successfully!");
    } catch (error) {
      console.error("Error uploading file to S3:", error.message);
      throw error;
    }
  };

  // Check if transcription is completed
  const checkForTranscript = async () => {
    try {
      setCheckingTranscript(true);
      if (!presignedUrl) {
        console.error("Presigned URL not available for checking transcript.");
        return;
      }

      const response = await fetch(presignedUrl, { method: "HEAD" });
      console.log("Polling response status:", response.status);

      if (response.ok) {
        console.log("Transcript file detected!");
        setStep(3); // Move to the next step
      } else {
        console.log("File not available yet, status:", response.status);
      }
    } catch (error) {
      console.error("Error during polling:", error);
    } finally {
      setCheckingTranscript(false);
    }
  };

  // Poll for transcription completion
  useEffect(() => {
    if (step === 2) {
      const interval = setInterval(async () => {
        await checkForTranscript();
      }, 5000); // Check every 5 seconds

      return () => clearInterval(interval);
    }
  }, [step, presignedUrl]);

  // Check for progress note availability
  const checkForProgressNote = async () => {
    try {
      if (!progressNoteHeadUrl) {
        console.error("Progress note HEAD URL is not available.");
        return;
      }

      const response = await fetch(progressNoteHeadUrl, { method: "HEAD" });
      console.log("Progress note HEAD response status:", response.status);

      if (response.ok) {
        console.log("Progress note is available!");
        setProgressNoteAvailable(true);
      } else {
        console.log("Progress note not yet available.");
      }
    } catch (error) {
      console.error("Error checking progress note status:", error);
    }
  };

  // Poll for progress note availability
  useEffect(() => {
    if (step === 3 && !progressNoteAvailable) {
      const interval = setInterval(async () => {
        await checkForProgressNote();
      }, 5000); // Check every 5 seconds

      return () => clearInterval(interval);
    }
  }, [step, progressNoteHeadUrl, progressNoteAvailable]);

  // Handle file upload
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];

    if (file && file.type === "audio/mpeg") {
      setUploading(true);
      setUploadedFile(file);

      try {
        const presignedUrlEndpoint =
          "https://eonqyr7gp9.execute-api.us-east-1.amazonaws.com/dev/generate-s3-url";
        const {
          upload_url,
          transcript_url,
          transcript_get_url,
          progress_note_head_url,
          progress_note_get_url,
        } = await fetchPresignedUrl(presignedUrlEndpoint);

        setPresignedUrl(transcript_url); 
        setTranscriptGetUrl(transcript_get_url); 
        setProgressNoteHeadUrl(progress_note_head_url); 
        setProgressNoteGetUrl(progress_note_get_url); 

        await uploadToS3(upload_url, file);
        setStep(2); // Move to transcription in progress
      } catch (error) {
        alert("Error uploading file. Please try again.");
      } finally {
        setUploading(false);
      }
    } else {
      alert("Please upload a valid .mp3 file.");
    }
  };

  
  const fetchAdditionalFile = async () => {
    try {
      if (!progressNoteGetUrl) {
        throw new Error("Progress note GET URL not available.");
      }

      const response = await fetch(progressNoteGetUrl);
      if (!response.ok) {
        throw new Error("Failed to fetch the progress note.");
      }
      const fileBlob = await response.blob();
      const fileUrl = window.URL.createObjectURL(fileBlob);
      const audioFileName = uploadedFile.name.replace(/\.[^/.]+$/, "");
      const downloadName = `progress-note-${audioFileName}.txt`;
      // Trigger file download
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = downloadName;
      link.click();
      console.log("Progress note downloaded.");
    } catch (error) {
      console.error("Error fetching the progress note:", error);
    }
  };

  const fetchTranscriptFile = async () => {
    try {
      if (!TranscriptGetUrl) {
        throw new Error("Transcript GET URL not available.");
      }
  
      const response = await fetch(TranscriptGetUrl);
      if (!response.ok) {
        throw new Error("Failed to fetch the transcript.");
      }
      const fileBlob = await response.blob();
      const fileUrl = window.URL.createObjectURL(fileBlob);
      const audioFileName = uploadedFile.name.replace(/\.[^/.]+$/, "");
      const downloadName = `transcript-${audioFileName}.txt`;
      // Trigger file download
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = downloadName;
      link.click();
      console.log("Transcript downloaded.");
    } catch (error) {
      console.error("Error fetching the transcript:", error);
    }
  };
  
  const handleBackToHome = () => {
    setStep(1); // Reset to the upload step
    setUploadedFile(null); // Clear uploaded file
    setUploading(false); // Reset uploading state
    setCheckingTranscript(false); // Reset transcript checking
    setPresignedUrl(null); // Clear transcript URL
    setTranscriptGetUrl(null); // Clear transcript Get URL
    setProgressNoteHeadUrl(null); // Clear progress note head URL
    setProgressNoteGetUrl(null); // Clear progress note Get URL
    setProgressNoteAvailable(false); // Reset progress note availability
  };


  return (
    <div style={styles.container}>
      <div style={styles.topBar}>
        <img src={logo} alt="OHSU Logo" style={styles.logo} />
        <h1 style={styles.topBarTitle}>Oregon Health & Science University</h1>
      </div>

      <div style={styles.content}>
        <h2 style={styles.subtitle}>Generate Progress Note</h2>
        {step === 1 && (
          <>
            <h3 style={styles.uploadTitle}>Upload Audio</h3>
            <div style={styles.uploadBox}>
              <input
                type="file"
                accept=".mp3"
                style={styles.fileInput}
                onChange={handleFileUpload}
              />
              <img
               src={upload_icon} 
               alt="Upload Icon"
               style={styles.uploadImage}
              />
              <div style={styles.uploadText}>
                <p>{uploading ? "Uploading..." : "Drag and drop audio file here"}</p>
                {!uploading && (
                  <p>
                    or <span style={styles.browse}>browse</span> file to upload
                  </p>
                )}
              </div>
            </div>
            <p style={styles.supportedFormats}>Supported formats: .mp3</p>
          </>
        )}

        {step >= 2 && (
  <div style={styles.progressContainer}>
    {/* Step 1: Audio File Upload */}
    <div style={styles.step}>
      <div style={styles.stepIcon}>
        {step === 1 ? (
          <div className="animatedDot"></div> 
        ) : (
          <div style={styles.completedStep}>
            <span style={styles.checkMark}>✔</span>
          </div>
        )}
      </div>
      <div style={styles.stepContent}>
        <span>Audio file uploaded</span>
      </div>
    </div>
    {/* Line before Step 2 */}
    {step > 2 && <div style={styles.solidLine}></div>}
    {step === 2 && <div style={styles.dottedLine}></div>}

    {/* Step 2: Transcription */}
    <div style={styles.step}>
      <div style={styles.stepIcon}>
        {step === 2 ? (
          <div className="animatedDot"></div> 
        ) : (
          <div style={styles.completedStep}>
            <span style={styles.checkMark}>✔</span>
          </div>
        )}
      </div>
      <div style={styles.stepContent}>
        <span>
          {step === 2 ? "Transcription in process" : "Transcription completed"}
        </span>
      </div>
    </div>
    {/* Line before Step 3 */}
    {progressNoteAvailable ? (
      <div style={styles.solidLine}></div> // Solid line if progress note is ready
    ) : (
      step === 3 && <div style={styles.dottedLine}></div> // Dotted line if progress note is in progress
    )}

    {/* Step 3: Progress Note Generation */}
<div style={styles.step}>
  <div style={styles.stepIcon}>
    {step === 3 && !progressNoteAvailable ? (
      <div className="animatedDot"></div> // Animated dot for step 3
    ) : (
      <div style={progressNoteAvailable ? styles.completedStep : styles.inactiveStep}>
        {progressNoteAvailable ? <span style={styles.checkMark}>✔</span> : null}
      </div>
    )}
  </div>
  <div style={styles.stepContent}>
    <span>
      {step < 3
        ? "Progress note generation" 
        : progressNoteAvailable
        ? "Progress note generated" // Display when progress note is ready
        : "Generating progress note"} 
    </span>
  </div>
</div>

  </div>
        )}


        {/* Download Progress Note Button */}
{/* Conditional rendering for the "Download Progress Note" button */}
{step >= 2 && (
  <div style={styles.buttonContainer}>

    {/* Download Transcript Button */}
    <button
          onClick={TranscriptGetUrl ? fetchTranscriptFile : null}
          style={
            progressNoteAvailable
              ? styles.trDownloadButtonActive
              : styles.trDownloadButtonInactive
          }
          disabled={!progressNoteAvailable}
        >
          Download Transcript
    </button>

    <button
      onClick={progressNoteAvailable ? fetchAdditionalFile : null} // Enable action only when progress note is ready
      style={
        progressNoteAvailable
          ? styles.downloadButtonActive 
          : styles.downloadButtonInactive 
      }
      disabled={!progressNoteAvailable} // Disable the button when the progress note is unavailable
    >
      Download Progress Note
    </button>
  </div>
)}

{/* Back to Home Button */}
{progressNoteAvailable && TranscriptGetUrl && (
  <div style={styles.backButtonContainer}>
    <button onClick={handleBackToHome} style={styles.backButton}>
      &lt; Back to home
    </button>
  </div>
)}


      </div>
    </div>
  );
};

const styles = {
  container: {
    fontFamily: "Lato, sans-serif",
    minHeight: "100vh",
    backgroundColor: "#f5f5f5",
    margin: 0,
    padding: 0,
  },
  topBar: {
    backgroundColor: "#0E4D8F",
    color: "white",
    display: "flex",
    alignItems: "center",
    padding: "10px 20px",
    height: "110px",
  },
  logo: {
    height: "80px",
    marginRight: "15px",
    marginLeft: "80px",
  },
  topBarTitle: {
    fontSize: "30px",
    fontWeight: "bold",
    fontFamily: "Lato, sans-serif",
    margin: 0,
    marginLeft: "15px",
  },
  content: {
    textAlign: "center",
    marginTop: "40px",
    padding: "20px",
  },
  subtitle: {
    fontSize: "28px",
    fontFamily: "Lato, sans-serif",
    color: "#0E4D8F",
    marginTop: "0px",
    marginBottom: "40px",
    fontWeight: "bold",
    marginLeft: "-965px",
  },
  uploadBox: {
    border: "1px dashed #044D91",
    borderRadius: "8px",
    width: "420px",
    height: "340px",
    margin: "0 auto",
    backgroundColor: "rgba(4, 77, 145, 0.05)",
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
  },
  fileInput: {
    position: "absolute",
    opacity: 0,
    width: "100%",
    height: "100%",
    top: 0,
    left: 0,
    cursor: "pointer",
  },
  uploadTitle: {
    fontSize: "22px",
    fontFamily: "Lato, sans-serif",
    fontWeight: 520,
    color: "#0E4D8F", 
    marginBottom: "20px",
    marginLeft: "-290px",
  },
  uploadImage: {
    width: "60px", 
    height: "60px",
    marginBottom: "20px", 
  },
  uploadText: {
    color: "#0E4D8F",
    fontWeight: 500,
    textAlign: "center",
  },
  browse: {
    color: "#85B21F",
    textDecoration: "underline",
    cursor: "pointer",
  },
  supportedFormats: {
    fontSize: "16px",
    fontFamily: "Lato, sans-serif",
    color: "#0E4D8F",
    marginTop: "20px",
    marginLeft: "-250px",
  },
  progressContainer: {
    display: "flex",
    flexDirection: "column", // Stack steps vertically
    alignItems: "flex-start", // Align content to the left
    margin: "20px 600px",
    position: "relative",
  },
  dottedLine: {
    borderLeft: "2px dotted #0E4D8F", // Dotted line style
    height: "40px", // Height of the connector
    marginLeft: "19px", // Align with the center of the icon
  },
  solidLine: {
    borderLeft: "2px solid #0E4D8F", // Solid line style
    height: "40px", // Height of the connector
    marginLeft: "19px", // Align with the center of the icon
  },
  step: {
    fontSize: "16px",
    fontFamily: "Lato, sans-serif",
    color: "black",
    fontWeight: "bold",
    display: "flex",
    alignItems: "center", // Align icon and text horizontally
    gap: "10px", // Space between icon and text
    marginBottom: "20px", // Space between steps
    position: "relative",
  },
  stepIcon: {
    minWidth: "40px", 
    height: "40px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  completedStep: {
    width: "30px",
    height: "30px",
    backgroundColor: "#009C34",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "white",
    fontWeight: "bold",
  },
  activeStep: {
    width: "30px",
    height: "30px",
    backgroundColor: "#044D91",
    borderRadius: "50%",
    border: "4px solid white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "white",
    fontWeight: "bold",
  },
  inactiveStep: {
    width: "30px",
    height: "30px",
    backgroundColor: "#ccc",
    borderRadius: "50%",
  },
  buttonContainer: {
    position: "absolute", // Position relative to the nearest positioned parent
    top: "580px", // Distance from the top of the parent
    right: "200px", // Distance from the left of the parent
    margin: 0, 
    display: "flex",
    gap: "20px",
  },
  downloadButtonActive: {
    backgroundColor: "#FFC72D", // Yellow color
    color: "black", // Black text
    border: "none",
    borderRadius: "20px", // Rounded edges
    marginLeft: "18px",
    padding: "10px 20px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
    boxShadow: "0px 4px 6px rgba(0, 0, 0, 0.2)", 
    transition: "background-color 0.3s", // Smooth hover effect
  },
  downloadButtonInactive: {
    backgroundColor: "#ccc", // Grey color
    color: "#414a4c", 
    border: "none",
    borderRadius: "20px", // Rounded edges
    marginLeft: "18px",
    padding: "10px 20px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "not-allowed", // Show "disabled" cursor
    boxShadow: "none", // No shadow for inactive state
  },
  trDownloadButtonActive: {
    backgroundColor: "#FFFFFF", // White background color
    color: "#0E4D8F", // Blue text color
    border: "1px solid #0E4D8F", // Blue border
    borderRadius: "20px", // Rounded edges
    padding: "10px 20px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
    transition: "all 0.3s ease", // Smooth transition
    boxShadow: "0px 4px 6px rgba(0, 0, 0, 0.1)", // Subtle shadow
  },
  trDownloadButtonInactive: {
    backgroundColor: "#ccc", // Grey background for inactive state
    color: "#414a4c", // Grey text
    border: "1px solid #ccc", // Match border with background
    borderRadius: "20px",
    padding: "10px 20px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "not-allowed", // Disabled cursor
    boxShadow: "none", // No shadow for inactive
  },
  backButtonContainer: {
    position: "absolute", // Position relative to the nearest positioned parent
    top: "590px", // Distance from the top of the parent
    left: "100px", // Distance from the left of the parent
    margin: 0, 
    display: "flex",
    gap: "20px",
  },
  backButton: {
    backgroundColor: "transparent", // Transparent background
    color: "#0E4D8F", // Blue text
    border: "none", // No border
    fontSize: "18px",
    cursor: "pointer",
    textDecoration: "none", // Remove underline
  },
  backButtonHover: {
    textDecoration: "underline", // Underline on hover
  },
  
  
};

export default AudioTranscribe;
